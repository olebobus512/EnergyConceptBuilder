use crate::{model::*, storage::*};
use uuid::Uuid;
pub fn sample() -> (tempfile::TempDir, Session) {
    let dir = tempfile::tempdir().unwrap();
    let p = Project {
        meta: Meta {
            id: Uuid::new_v4(),
            name: "Проект 一".into(),
            template: "Concept Demo".into(),
            ..Default::default()
        },
        ..Default::default()
    };
    let s = Session::create(dir.path(), p).unwrap();
    (dir, s)
}
#[test]
fn roundtrip() {
    let (_dir, mut s) = sample();
    let mut other = Session::open(s.path.clone()).unwrap();
    let old = s.project.clone();
    assert_eq!(old, other.project);
    let mut p = old.clone();
    p.entities[1].name = "Площадь".into();
    s.save(p.clone()).unwrap();
    assert!(other.save(old.clone()).is_err());
    assert_eq!(s.previous(&s.history().unwrap()[0]).unwrap(), old);
    assert_eq!(Session::open(s.path).unwrap().project, p)
}
#[test]
fn guard() {
    let (_dir, mut s) = sample();
    assert!(safe(s.root(), "Assets/../x").is_err());
    assert!(safe(s.root(), "C:/secret").is_err());
    let mut p = s.project.clone();
    p.entities[0].parent = Some(p.entities[0].id);
    assert!(s.save(p).is_err());
    let e = std::fs::read_dir(s.root().join("Maps"))
        .unwrap()
        .next()
        .unwrap()
        .unwrap();
    std::fs::write(e.path(), b"{}").unwrap();
    assert!(Session::open(s.path).is_err());
}

#[test]
fn demo_logic() {
    let (_dir, s) = sample();
    let p = &s.project;
    let a = crate::analysis::analyze(p, s.root());
    assert!(
        a.issues
            .iter()
            .all(|v| serde_json::to_value(v).unwrap()["level"] != "Error")
    );
    let mut balance = p
        .entities
        .iter()
        .find(|e| e.name == "Balance")
        .unwrap()
        .clone();
    assert!(
        crate::analysis::simulate(&balance, "Purchase")
            .unwrap()
            .contains("50 → 40")
    );
    balance.fields[0].value = "9".into();
    assert!(
        crate::analysis::simulate(&balance, "Purchase")
            .unwrap()
            .contains("9 → 9")
    );
    let mut broken = p.clone();
    broken.entities.retain(|e| e.name != "Inventory");
    assert!(
        crate::analysis::analyze(&broken, s.root())
            .issues
            .iter()
            .any(|i| serde_json::to_value(i).unwrap()["message"]
                .as_str()
                .unwrap()
                .contains("Broken"))
    );
}
#[test]
fn package_mcp_assets_and_proofs() {
    let (dir, mut s) = sample();
    let root = s.root().to_owned();
    let file = dir.path().join("текст.txt");
    std::fs::write(&file, "Привет").unwrap();
    let asset = crate::assets::import(&root, &file).unwrap();
    assert!(
        crate::assets::preview(&root, &asset)
            .unwrap()
            .starts_with("data:text/plain")
    );
    let mut p = s.project.clone();
    p.entities.push(asset);
    s.save(p.clone()).unwrap();
    let id = p
        .entities
        .iter()
        .find(|e| e.name == "Inventory")
        .unwrap()
        .id;
    let r = crate::rattle::verify(dir.path(), &p, id, "").unwrap();
    assert_eq!(r["status"], "Toolchain Unavailable");
    p.entities[1].description += "Changed";
    assert_eq!(
        crate::rattle::reports(dir.path(), &p).unwrap()[0]["status"],
        "Outdated"
    );
    let export = crate::export::write(
        dir.path(),
        &root,
        &p,
        None,
        "Package",
        true,
        serde_json::json!([]),
    )
    .unwrap();
    assert!(
        export.join("context.json").exists()
            && export.join(&p.entities.last().unwrap().file).exists()
    );
    assert!(
        !crate::mcp::call(&s, "get_references", &serde_json::json!({"id":id}))
            .unwrap()
            .as_array()
            .unwrap()
            .is_empty()
    );
    assert!(crate::mcp::call(&s, "write", &serde_json::json!({})).is_err());
}
#[test]
#[ignore]
fn release_demo() {
    let dest = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../релиз");
    let p = Project {
        meta: Meta {
            id: Uuid::new_v4(),
            name: "Concept Demo".into(),
            template: "Concept Demo".into(),
            cover: None,
            dimension: "2D".into(),
            engine: "Engine Independent".into(),
            units: "m".into(),
            genre: "Adventure".into(),
            platforms: "Windows".into(),
            mode: "Single player".into(),
            description: "Inventory, market and purchase rules".into(),
            version: String::new(),
        },
        entities: vec![],
    };
    let demo = Session::create(&dest, p).unwrap();
    assert_eq!(
        Session::open(demo.path.clone()).unwrap().project,
        demo.project
    )
}
