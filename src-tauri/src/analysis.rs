use crate::{model::*, storage::safe};
use anyhow::{Context, Result, ensure};
use serde::Serialize;
use std::{
    collections::{BTreeMap, HashMap, HashSet},
    path::Path,
};
use uuid::Uuid;
#[derive(Serialize)]
pub struct Issue {
    pub id: Uuid,
    field: String,
    level: String,
    message: String,
}
#[derive(Serialize)]
pub struct Edge {
    pub from: Uuid,
    pub to: Uuid,
    pub kind: String,
}
#[derive(Serialize, Default)]
pub struct Analysis {
    pub edges: Vec<Edge>,
    pub issues: Vec<Issue>,
    inherited: BTreeMap<Uuid, Vec<Field>>,
}
fn valid(f: &Field) -> bool {
    let s = f.value.trim();
    if s.is_empty() {
        return !f.required;
    }
    let json = serde_json::from_str::<serde_json::Value>(s).unwrap_or_default();
    match f.kind.as_str() {
        "Integer" => s.parse::<i64>().is_ok(),
        "Float" => s.parse::<f64>().is_ok_and(f64::is_finite),
        "Boolean" => matches!(s, "true" | "false"),
        "Color" => {
            s.starts_with('#') && s.len() == 7 && s[1..].bytes().all(|c| c.is_ascii_hexdigit())
        }
        "Vector2" | "Vector3" => json.as_array().is_some_and(|a| {
            a.len() == if f.kind == "Vector2" { 2 } else { 3 } && a.iter().all(|v| v.is_number())
        }),
        "Array" => json.is_array(),
        "Custom Structure" => json.is_object(),
        k if k.ends_with("Reference") => Uuid::parse_str(s).is_ok(),
        "String" | "Enum" => true,
        _ => false,
    }
}
pub fn refs(s: &str) -> impl Iterator<Item = Uuid> + '_ {
    s.split("[[")
        .skip(1)
        .filter_map(|a| a.split_once("]]").and_then(|(id, _)| id.parse().ok()))
}
pub fn owners(p: &Project) -> HashMap<Uuid, Uuid> {
    let mut ids = HashMap::new();
    for e in &p.entities {
        ids.insert(e.id, e.id);
        for f in &e.fields {
            ids.insert(f.id, e.id);
        }
        for r in &e.rules {
            ids.insert(r.id, e.id);
        }
    }
    ids
}
pub fn analyze(p: &Project, root: &Path) -> Analysis {
    let ids = owners(p);
    let mut a = Analysis::default();
    for e in &p.entities {
        let id = e.id;
        let mut issue = |field: &str, level: &str, msg: &str| {
            a.issues.push(Issue {
                id,
                field: field.into(),
                level: level.into(),
                message: msg.into(),
            })
        };
        if e.name.trim().is_empty() {
            issue("General", "Error", "Missing name")
        }
        if e.description.is_empty() && e.kind == "Object" {
            issue("Description", "Suggestion", "Add a description")
        }
        if e.kind == "Asset" && !safe(root, &e.file).is_ok_and(|x| x.is_file()) {
            issue("Assets", "Error", "Missing file")
        }
        if !e.rt.is_empty() {
            issue(
                "Rattle",
                "Information",
                "Contract present · see verification report",
            )
        }
        let inherited = p.inherited(e);
        a.inherited
            .insert(id, inherited.values().map(|f| (*f).clone()).collect());
        let mut edge = |to: Uuid, kind: &str| {
            a.edges.push(Edge {
                from: id,
                to,
                kind: kind.into(),
            })
        };
        if let Some(parent) = e.parent {
            edge(parent, "Located In")
        }
        for l in &e.links {
            edge(l.target, &l.kind)
        }
        for item in &e.items {
            if let Some(t) = item.target {
                edge(t, "Contains")
            }
        }
        for t in refs(&e.description) {
            edge(t, "References")
        }
        let mut names = HashSet::new();
        for f in &e.fields {
            let key = f.id.to_string();
            if !names.insert((&f.group, &f.name)) || f.name.trim().is_empty() {
                issue(&key, "Error", "Empty or duplicate field")
            }
            if !valid(f) {
                issue(&key, "Error", &format!("{} · expected {}", f.name, f.kind))
            }
            if f.group == "Properties" && inherited.get(&f.name).is_some_and(|v| v.kind != f.kind) {
                issue(&key, "Error", "Incompatible override")
            }
            if f.kind.ends_with("Reference")
                && let Ok(t) = f.value.parse()
            {
                edge(t, "References");
                if let Some(target) = p.get(t)
                    && f.kind != "Object Reference"
                    && !f.kind.starts_with(&target.kind)
                {
                    issue(&key, "Error", "Wrong reference type")
                }
            }
            for t in refs(&f.description) {
                edge(t, "References")
            }
        }
        let mut rules = HashMap::new();
        for r in &e.rules {
            for t in refs(&r.description) {
                edge(t, "References")
            }
            if !e
                .fields
                .iter()
                .any(|f| f.group == "Events" && f.name == r.event)
            {
                issue("Logic", "Error", "Undefined event")
            }
            if !e
                .fields
                .iter()
                .any(|f| Some(f.id) == r.variable && matches!(f.kind.as_str(), "Integer" | "Float"))
            {
                issue("Logic", "Error", "Expected numeric variable")
            }
            for state in [&r.from, &r.to] {
                if !state.is_empty()
                    && !e
                        .fields
                        .iter()
                        .any(|f| f.group == "States" && f.name == *state)
                {
                    issue("Logic", "Error", "Unknown state")
                }
            }
            if let Some(other) = rules.insert(
                (&r.event, &r.from, r.variable, &r.op, r.threshold.to_bits()),
                r,
            ) && (other.to != r.to || other.delta != r.delta)
            {
                issue("Logic", "Warning", "Conflicting actions")
            }
        }
    }
    let mut deps: HashMap<Uuid, Vec<Uuid>> = HashMap::new();
    for l in &a.edges {
        if !ids.contains_key(&l.to) {
            a.issues.push(Issue {
                id: l.from,
                field: "Relationships".into(),
                level: "Error".into(),
                message: format!("Broken {} · {}", l.kind, l.to),
            })
        }
        if matches!(l.kind.as_str(), "Depends On" | "Inherits From" | "Requires") {
            deps.entry(l.from).or_default().push(l.to);
        }
    }
    for (&id, next) in &deps {
        let mut seen = HashSet::new();
        let mut todo = next.clone();
        while let Some(n) = todo.pop() {
            if n == id {
                a.issues.push(Issue {
                    id,
                    field: "Relationships".into(),
                    level: "Warning".into(),
                    message: "Dependency cycle".into(),
                });
                break;
            }
            if seen.insert(n)
                && let Some(children) = deps.get(&n)
            {
                todo.extend(children)
            }
        }
    }
    a
}
pub fn simulate(e: &Entity, event: &str) -> Result<String> {
    ensure!(
        e.fields
            .iter()
            .any(|f| f.group == "Events" && f.name == event),
        "Unknown event"
    );
    let mut state = e
        .fields
        .iter()
        .find(|f| f.group == "States")
        .map(|f| f.name.clone())
        .unwrap_or_default();
    let mut values = HashMap::new();
    let mut output = vec![];
    for r in e.rules.iter().filter(|r| r.event == event) {
        let f = e
            .fields
            .iter()
            .find(|f| Some(f.id) == r.variable)
            .context("Unknown variable")?;
        let x = *values.entry(f.id).or_insert(f.value.parse::<f64>()?);
        let y = r.threshold;
        let pass = (r.from.is_empty() || r.from == state)
            && match r.op.as_str() {
                ">=" => x >= y,
                "<=" => x <= y,
                ">" => x > y,
                "<" => x < y,
                "=" => x == y,
                "!=" => x != y,
                _ => false,
            };
        let result = if pass { x + r.delta } else { x };
        ensure!(
            result.is_finite() && (f.kind != "Integer" || result.fract() == 0.),
            "Invalid result"
        );
        if pass && !r.to.is_empty() {
            state = r.to.clone()
        }
        values.insert(f.id, result);
        output.push(format!(
            "{} · {} = {} → {} · {} · {}",
            r.name, f.name, x, result, pass, state
        ));
    }
    Ok(output.join("\n"))
}
