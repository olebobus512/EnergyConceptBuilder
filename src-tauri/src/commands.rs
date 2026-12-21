use crate::{analysis, assets, export, model::*, rattle, storage::*};
use anyhow::{Context, Result, bail, ensure};
use serde_json::{Value, from_value, json, to_value};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri::Manager;
static ACTIVE: Mutex<Option<Session>> = Mutex::new(None);
static BASE: Mutex<Option<PathBuf>> = Mutex::new(None);
fn recent(data: &Path) -> Vec<PathBuf> {
    fs::read(data.join("recent.json"))
        .ok()
        .and_then(|b| serde_json::from_slice(&b).ok())
        .unwrap_or_default()
}
fn remember(data: &Path, s: Session) -> Result<Value> {
    let mut paths = recent(data);
    paths.retain(|x| x != &s.path);
    paths.insert(0, s.path.clone());
    paths.truncate(40);
    fs::create_dir_all(data)?;
    atomic(&data.join("recent.json"), &serde_json::to_vec(&paths)?)?;
    let result = json!({"path":s.path,"project":s.project});
    *ACTIVE.lock().unwrap() = Some(s);
    Ok(result)
}
fn handle(op: &str, a: Value, data: &Path) -> Result<Value> {
    let arg = |k: &str| a[k].as_str().unwrap_or_default();
    match op {
        "startup" => {
            static SEEN: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
            let cli: Vec<_> = std::env::args_os().collect();
            if !SEEN.swap(true, std::sync::atomic::Ordering::SeqCst)
                && cli.len() == 3
                && cli[1] == "--open"
            {
                return remember(data, Session::open(std::path::absolute(&cli[2])?)?);
            }
            return Ok(Value::Null);
        }
        "recent" => {
            return Ok(Value::Array(
                recent(data)
                    .iter()
                    .filter_map(|path| {
                        let m: Value = serde_json::from_slice(&read(path, 16 << 20).ok()?).ok()?;
                        let meta: Meta = from_value(m["meta"].clone()).ok()?;
                        let cover = meta.cover.and_then(|id| {
                            let root = path.parent()?;
                            let prefix = format!("Assets/{id}-");
                            let rel = m["records"]
                                .as_array()?
                                .iter()
                                .filter_map(|v| v.as_str())
                                .find(|r| r.starts_with(&prefix))?;
                            let record = read(&safe(root, rel).ok()?, 1 << 20).ok()?;
                            let e: Entity = serde_json::from_slice(&record).ok()?;
                            let file = safe(root, &e.file).ok()?;
                            if file.metadata().ok()?.len() > 1 << 20 {
                                return None;
                            }
                            assets::preview(root, &e)
                                .ok()
                                .filter(|s| s.starts_with("data:image/"))
                        });
                        Some(
                            json!({"path":path,"meta":meta,"modified":m["modified"],"cover":cover}),
                        )
                    })
                    .collect(),
            ));
        }
        "folder" => {
            let dir = rfd::FileDialog::new().pick_folder();
            if dir.is_some() {
                *BASE.lock().unwrap() = dir.clone();
            }
            return Ok(to_value(dir)?);
        }
        "create" => {
            let base = PathBuf::from(arg("base"));
            ensure!(
                Some(&base) == BASE.lock().unwrap().as_ref(),
                "Select destination"
            );
            let p = Project {
                meta: from_value(a["meta"].clone())?,
                entities: vec![],
            };
            check(&p)?;
            return remember(data, Session::create(&base, p)?);
        }
        "open" => {
            let path = if a["path"].is_string() {
                let p = PathBuf::from(arg("path"));
                ensure!(recent(data).contains(&p), "Use Open");
                p
            } else if let Some(p) = rfd::FileDialog::new()
                .add_filter("Energy Concept Builder", &["ecb"])
                .pick_file()
            {
                p
            } else {
                return Ok(Value::Null);
            };
            let mut s = Session::open(path)?;
            if a["copy"] == true {
                let Some(dir) = rfd::FileDialog::new().pick_folder() else {
                    return Ok(Value::Null);
                };
                let mut p = s.project.clone();
                p.meta.id = uuid::Uuid::new_v4();
                p.meta.name.push_str(" - Copy");
                p.meta.template = "Blank".into();
                for e in &p.entities {
                    if !e.file.is_empty() {
                        ensure!(
                            safe(s.root(), &e.file)?.is_file(),
                            "Missing resource {}",
                            e.name
                        )
                    }
                }
                let dest = Session::create(&dir, p)?;
                for e in &s.project.entities {
                    if !e.file.is_empty() {
                        let src = safe(s.root(), &e.file)?;
                        let to = safe(dest.root(), &e.file)?;
                        if !to.exists() {
                            fs::copy(src, to)?;
                        }
                    }
                }
                s = dest;
            }
            return remember(data, s);
        }
        "probe" => return Ok(json!(rattle::probe(arg("image"))?)),
        _ => {}
    }
    let mut guard = ACTIVE.lock().unwrap();
    let s = guard.as_mut().context("Open a project")?;
    let root = s.root().to_owned();
    match op {
        "history" => return Ok(json!(s.history()?)),
        "previous" => return Ok(json!(s.previous(arg("name"))?)),
        "preview" => {
            return Ok(json!(assets::preview(
                &root,
                &from_value(a["entity"].clone())?
            )?));
        }
        "assets" => {
            drop(guard);
            let files = rfd::FileDialog::new().pick_files().unwrap_or_default();
            return Ok(json!(
                files
                    .iter()
                    .map(|f| assets::import(&root, f))
                    .collect::<Result<Vec<_>>>()?
            ));
        }
        "simulate" => {
            return Ok(json!(analysis::simulate(
                &from_value(a["entity"].clone())?,
                arg("event")
            )?));
        }
        _ => {}
    }
    let p: Project = from_value(a["project"].clone())?;
    check(&p)?;
    ensure!(p.meta.id == s.project.meta.id, "Project mismatch");
    if op == "save" {
        s.save(p)?;
        return Ok(Value::Null);
    }
    drop(guard);
    match op {
        "analyze" => Ok(json!(analysis::analyze(&p, &root))),
        "export" => {
            let Some(base) = rfd::FileDialog::new().pick_folder() else {
                return Ok(Value::Null);
            };
            Ok(json!(export::write(
                &base,
                &root,
                &p,
                from_value(a["id"].clone())?,
                arg("format"),
                a["dependencies"] == true,
                rattle::reports(data, &p)?
            )?))
        }
        "verify" => Ok(json!(rattle::verify(
            data,
            &p,
            from_value(a["id"].clone())?,
            arg("image")
        )?)),
        "reports" => Ok(rattle::reports(data, &p)?),
        _ => bail!("Unknown operation"),
    }
}
#[tauri::command]
pub async fn request(app: tauri::AppHandle, op: String, args: Value) -> Result<Value, String> {
    let data = app.path().app_local_data_dir().map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        handle(&op, args, &data).map_err(|e| format!("{e:#}"))
    })
    .await
    .map_err(|e| e.to_string())?
}
