use crate::model::*;
use anyhow::{Context, Result, bail, ensure};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::HashSet,
    fs::{self, File},
    io::Write,
    path::{Path, PathBuf},
};
use uuid::Uuid;

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Manifest {
    schema: u32,
    meta: Meta,
    modified: u64,
    revision: Uuid,
    records: Vec<String>,
}
pub struct Session {
    pub path: PathBuf,
    pub project: Project,
    baseline: Vec<u8>,
}
pub fn safe(root: &Path, rel: &str) -> Result<PathBuf> {
    ensure!(!rel.is_empty() && rel.len() < 512, "Invalid path");
    let mut path = root.to_path_buf();
    for part in rel.split('/') {
        ensure!(
            !part.is_empty()
                && !part.starts_with("..")
                && !part.ends_with('.')
                && part
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b)),
            "Invalid path {rel}"
        );
        path.push(part);
        match path.symlink_metadata() {
            Ok(md) => {
                ensure!(!md.is_symlink(), "Link rejected");
                #[cfg(windows)]
                {
                    use std::os::windows::fs::MetadataExt;
                    ensure!(md.file_attributes() & 0x400 == 0, "Reparse point rejected");
                }
            }
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
            Err(e) => return Err(e.into()),
        }
    }
    Ok(path)
}
pub fn read(p: &Path, max: u64) -> Result<Vec<u8>> {
    let m = p
        .metadata()
        .with_context(|| format!("Missing {}", p.display()))?;
    ensure!(
        m.is_file() && m.len() <= max,
        "Invalid or oversized file {}",
        p.display()
    );
    Ok(fs::read(p)?)
}
pub fn atomic(path: &Path, data: &[u8]) -> Result<()> {
    let mut tmp = tempfile::NamedTempFile::new_in(path.parent().unwrap())?;
    tmp.write_all(data)?;
    tmp.as_file().sync_all()?;
    tmp.persist(path)?;
    Ok(())
}
pub fn digest(data: &[u8]) -> String {
    format!("{:x}", Sha256::digest(data))
}
pub fn check(p: &Project) -> Result<()> {
    ensure!(!p.meta.name.trim().is_empty(), "Project name required");
    let lookup: std::collections::HashMap<_, _> = p.entities.iter().map(|e| (e.id, e)).collect();
    let mut ids = HashSet::from([p.meta.id, Uuid::nil()]);
    ensure!(!p.meta.id.is_nil(), "Invalid project");
    for e in &p.entities {
        for id in std::iter::once(e.id)
            .chain(e.fields.iter().map(|f| f.id))
            .chain(e.rules.iter().map(|f| f.id))
            .chain(e.items.iter().map(|f| f.id))
        {
            ensure!(ids.insert(id), "Duplicate UUID")
        }
        let mut seen = HashSet::new();
        let mut parent = e.parent;
        while let Some(id) = parent {
            ensure!(seen.insert(id), "Category cycle");
            let c = lookup.get(&id).context("Missing parent")?;
            ensure!(c.kind == "Category", "Invalid category");
            parent = c.parent
        }
        if !e.file.is_empty() {
            ensure!(
                e.kind == "Asset"
                    && e.file.starts_with("Assets/Files/")
                    && e.file.split('/').count() == 3,
                "Invalid asset"
            );
        }
    }
    Ok(())
}
fn decode(root: &Path, bytes: &[u8]) -> Result<Project> {
    let m: Manifest = serde_json::from_slice(bytes)?;
    ensure!(m.schema == 1, "Unsupported ECB schema {}", m.schema);
    let mut entities = vec![];
    let mut total = 0;
    for rel in m.records {
        ensure!(
            rel.ends_with(".json") && rel.split('/').count() == 2,
            "Invalid record"
        );
        let data = read(&safe(root, &rel)?, 16 << 20)?;
        total += data.len();
        ensure!(total <= 128 << 20, "Project too large");
        let e: Entity = serde_json::from_slice(&data)?;
        ensure!(
            rel == record_name(&e, &data),
            "Changed or corrupt record {rel}"
        );
        if !e.file.is_empty() {
            safe(root, &e.file)?;
        }
        entities.push(e);
    }
    let p = Project {
        meta: m.meta,
        entities,
    };
    check(&p)?;
    Ok(p)
}
fn record_name(e: &Entity, data: &[u8]) -> String {
    format!("{}/{}-{}.json", e.folder(), e.id, digest(data))
}
impl Session {
    pub fn open(path: PathBuf) -> Result<Self> {
        ensure!(
            path.extension().is_some_and(|s| s == "ecb") && !path.symlink_metadata()?.is_symlink(),
            "Expected .ecb"
        );
        let baseline = read(&path, 16 << 20)?;
        let project = decode(path.parent().context("Missing root")?, &baseline)?;
        Ok(Self {
            path,
            baseline,
            project,
        })
    }
    pub fn root(&self) -> &Path {
        self.path.parent().unwrap()
    }
    pub fn create(base: &Path, mut p: Project) -> Result<Self> {
        let n = p.meta.name.trim();
        ensure!(
            n.len() <= 140
                && !n.is_empty()
                && !n.ends_with('.')
                && !n.contains(['/', '\\', ':', '*', '?', '"', '<', '>', '|']),
            "Invalid project name"
        );
        let root = base.join(n);
        fs::create_dir(&root).context("Choose a new project directory")?;
        let path = root.join(format!("{n}.ecb"));
        for dir in [
            "Categories",
            "Objects",
            "Interfaces",
            "Maps",
            "Logic",
            "Tests",
            "Assets/Files",
            "Specifications/Rattle",
            "Specifications/AnTT",
            "Documentation",
            ".ecb-cache/history",
        ] {
            fs::create_dir_all(root.join(dir))?
        }
        fs::write(root.join(".gitignore"), ".ecb-cache/\n")?;
        fs::write(
            root.join(".gitattributes"),
            "*.json -text\n*.ecb -text\nAssets/Files/** -text\n",
        )?;
        if p.meta.template == "Concept Demo" {
            crate::demo::populate(&mut p, &root)?
        } else if p.meta.template != "Blank" {
            for n in ["World", "Characters", "Items", "Systems", "User Interface"] {
                p.entities.push(Entity::new(n, "Category", None))
            }
        }
        let mut s = Self {
            path,
            baseline: vec![],
            project: Project::default(),
        };
        s.save(p)?;
        Ok(s)
    }
    pub fn history(&self) -> Result<Vec<String>> {
        let dir = safe(self.root(), ".ecb-cache/history")?;
        if !dir.exists() {
            return Ok(vec![]);
        }
        let mut files = fs::read_dir(dir)?
            .flatten()
            .filter_map(|f| f.file_name().into_string().ok())
            .filter(|n| n.ends_with(".ecb"))
            .collect::<Vec<_>>();
        files.sort();
        files.reverse();
        Ok(files)
    }
    pub fn previous(&self, name: &str) -> Result<Project> {
        ensure!(
            self.history()?.iter().any(|n| n == name),
            "Unknown revision"
        );
        let p = decode(
            self.root(),
            &read(
                &safe(self.root(), &format!(".ecb-cache/history/{name}"))?,
                16 << 20,
            )?,
        )?;
        ensure!(p.meta.id == self.project.meta.id, "Project mismatch");
        Ok(p)
    }
    pub fn save(&mut self, p: Project) -> Result<()> {
        check(&p)?;
        let root = self.root();
        let history = safe(root, ".ecb-cache/history")?;
        fs::create_dir_all(&history)?;
        let lock = File::options()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .open(safe(root, ".ecb-cache/write.lock")?)?;
        lock.try_lock().context("Another writer is active")?;
        if self.baseline.is_empty() {
            ensure!(!self.path.try_exists()?, "Already exists")
        } else if self.project.meta.id != p.meta.id || read(&self.path, 16 << 20)? != self.baseline
        {
            bail!("Project changed on disk. Export your changes before reopening.")
        }
        let mut records = vec![];
        let mut total = 0;
        for e in &p.entities {
            if !e.file.is_empty() {
                safe(root, &e.file)?;
            }
            let bytes = serde_json::to_vec_pretty(e)?;
            total += bytes.len();
            ensure!(
                bytes.len() <= 16 << 20 && total <= 128 << 20,
                "Project too large"
            );
            let rel = record_name(e, &bytes);
            let path = safe(root, &rel)?;
            if !path.try_exists()? {
                fs::create_dir_all(path.parent().unwrap())?;
                atomic(&path, &bytes)?
            } else {
                ensure!(read(&path, 16 << 20)? == bytes, "Corrupt record")
            }
            records.push(rel);
        }
        let bytes = serde_json::to_vec_pretty(&Manifest {
            schema: 1,
            meta: p.meta.clone(),
            revision: Uuid::new_v4(),
            modified: now(),
            records,
        })?;
        ensure!(bytes.len() <= 16 << 20, "Manifest too large");
        if !self.baseline.is_empty() {
            atomic(
                &history.join(format!("{}-{}.ecb", now(), Uuid::new_v4())),
                &self.baseline,
            )?
        }
        atomic(&self.path, &bytes)?;
        self.baseline = bytes;
        self.project = p;
        Ok(())
    }
}
