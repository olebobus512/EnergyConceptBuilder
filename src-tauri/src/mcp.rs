use crate::{analysis, export, rattle, storage::Session};
use anyhow::{Context, Result, ensure};
use serde_json::{Value, json};
use std::{
    io::{self, BufRead, Write},
    path::{Path, PathBuf},
};
use uuid::Uuid;
const TOOLS: [&str; 17] = [
    "get_project_info",
    "list_objects",
    "search_entities",
    "get_object",
    "get_category",
    "get_map",
    "get_ui_screen",
    "get_logic",
    "get_dependencies",
    "get_references",
    "list_assets",
    "get_asset_metadata",
    "get_formal_specification",
    "get_verification_results",
    "validate_project",
    "export_context",
    "get_project_changes",
];
pub fn call(s: &Session, name: &str, args: &Value) -> Result<Value> {
    let p = &s.project;
    let id: Option<Uuid> = serde_json::from_value(args["id"].clone())?;
    let item = || {
        p.get(id.context("Supply entity id")?)
            .context("Unknown entity")
    };
    let edges = || analysis::analyze(p, s.root());
    match name {
        "get_project_info" => Ok(json!(p.meta)),
        "list_objects" | "list_assets" | "search_entities" => {
            let q = args["query"].as_str().unwrap_or("").to_lowercase();
            Ok(Value::Array(
                p.entities
                    .iter()
                    .filter(|e| match name {
                        "list_objects" => e.kind != "Asset",
                        "list_assets" => e.kind == "Asset",
                        _ => format!("{} {}", e.name, e.description)
                            .to_lowercase()
                            .contains(&q),
                    })
                    .map(|e| json!({"id":e.id,"name":e.name,"kind":e.kind,"parent":e.parent}))
                    .collect(),
            ))
        }
        "get_logic" => Ok(json!(item()?.rules)),
        "get_formal_specification" => Ok(json!({"rt":item()?.rt,"antt":item()?.antt})),
        "get_dependencies" | "get_references" => {
            let id = item()?.id;
            let ids = analysis::owners(p);
            Ok(json!(
                edges()
                    .edges
                    .into_iter()
                    .filter(|e| if name == "get_dependencies" {
                        e.from == id
                    } else {
                        ids.get(&e.to) == Some(&id)
                    })
                    .collect::<Vec<_>>()
            ))
        }
        "get_verification_results" => {
            let data = std::env::var_os("LOCALAPPDATA")
                .map(PathBuf::from)
                .context("No app data")?
                .join("studio.suharik.energyconceptbuilder");
            rattle::reports(&data, p)
        }
        "validate_project" => Ok(json!(edges().issues)),
        "get_project_changes" => Ok(json!(s.history()?)),
        "export_context" => {
            if id.is_some() {
                item()?;
            }
            Ok(export::context(&export::scope(p, id, true)))
        }
        _ => {
            ensure!(TOOLS.contains(&name), "Unknown tool");
            Ok(json!(item()?))
        }
    }
}
pub fn run(path: &Path) -> Result<()> {
    Session::open(path.to_path_buf())?;
    let mut out = io::stdout().lock();
    for line in io::stdin().lock().lines() {
        let Ok(v) = serde_json::from_str::<Value>(&line?) else {
            continue;
        };
        if v.get("id").is_none() {
            continue;
        }
        let mut reply = json!({"jsonrpc":"2.0","id":v["id"]});
        match v["method"].as_str().unwrap_or("") {
            "initialize" => {
                reply["result"] = json!({"protocolVersion":"2025-06-18","capabilities":{"tools":{}},"serverInfo":{"name":"ecb","version":"0.1.0"}})
            }
            "ping" => reply["result"] = json!({}),
            "tools/list" => {
                reply["result"] = json!({"tools":TOOLS.iter().map(|n|json!({"name":n,"description":format!("Read {} from open ECB project. Use id from list_objects or list_assets.",n),"inputSchema":{"type":"object","properties":{"id":{"type":"string","format":"uuid"},"query":{"type":"string"}},"additionalProperties":false},"annotations":{"readOnlyHint":true}})).collect::<Vec<_>>()})
            }
            "tools/call" => {
                let params = &v["params"];
                let result = Session::open(path.to_path_buf()).and_then(|s| {
                    call(
                        &s,
                        params["name"].as_str().unwrap_or(""),
                        &params["arguments"],
                    )
                });
                reply["result"] = json!({"isError":result.is_err(),"content":[{"type":"text","text":match result{Ok(v)=>v.to_string(),Err(e)=>e.to_string()}}]})
            }
            _ => reply["error"] = json!({"code":-32601,"message":"Method not found"}),
        }
        writeln!(out, "{reply}")?;
        out.flush()?
    }
    Ok(())
}
