use crate::{model::*, storage::*};
use anyhow::{Context, Result, bail, ensure};
use serde_json::{Value, json};
use std::{
    fs,
    io::Read,
    path::{Path, PathBuf},
    process::{Command, Stdio},
    sync::atomic::{AtomicBool, Ordering},
    time::{Duration, Instant},
};
use uuid::Uuid;
pub const SHA: &str = "3237c1496bb7566637d2bacf51c67d8c984d4e56";
static CANCEL: AtomicBool = AtomicBool::new(false);
static BUSY: AtomicBool = AtomicBool::new(false);
#[tauri::command]
pub fn cancel() {
    CANCEL.store(true, Ordering::SeqCst)
}
fn docker() -> Command {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let mut c = Command::new(r"C:\Program Files\Docker\Docker\resources\bin\docker.exe");
        c.creation_flags(0x08000000);
        c
    }
    #[cfg(not(windows))]
    {
        Command::new("/usr/bin/docker")
    }
}
fn capture(mut stream: impl Read) -> String {
    let mut out = vec![];
    let _ = stream.by_ref().take(512 * 1024).read_to_end(&mut out);
    let _ = std::io::copy(&mut stream, &mut std::io::sink());
    String::from_utf8_lossy(&out).into_owned()
}
fn run(cmd: &mut Command, seconds: u64, name: &str) -> Result<(bool, String)> {
    let mut child = cmd
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .context("Docker CLI unavailable")?;
    let out = child.stdout.take().unwrap();
    let err = child.stderr.take().unwrap();
    let stdout = std::thread::spawn(move || capture(out));
    let stderr = std::thread::spawn(move || capture(err));
    let start = Instant::now();
    loop {
        if let Some(status) = child.try_wait()? {
            return Ok((
                status.success(),
                format!(
                    "{}\n{}",
                    stdout.join().unwrap_or_default(),
                    stderr.join().unwrap_or_default()
                ),
            ));
        }
        if start.elapsed() > Duration::from_secs(seconds)
            || (!name.is_empty() && CANCEL.load(Ordering::SeqCst))
        {
            let _ = child.kill();
            let _ = child.wait();
            if !name.is_empty() {
                let _ = run(docker().args(["rm", "-f", name]), 10, "");
            }
            bail!(if CANCEL.load(Ordering::SeqCst) {
                "Cancelled"
            } else {
                "Timeout"
            })
        }
        std::thread::sleep(Duration::from_millis(100))
    }
}
pub fn probe(image: &str) -> Result<String> {
    ensure!(
        image.starts_with("sha256:")
            && image.len() == 71
            && image[7..].bytes().all(|b| b.is_ascii_hexdigit()),
        "Select a trusted local Docker image ID (sha256:…)"
    );
    let (ok, log) = run(
        docker().args([
            "image",
            "inspect",
            "--format",
            r#"{{.Os}}/{{.Architecture}} {{index .Config.Labels "ecb.rattle"}}"#,
            image,
        ]),
        10,
        "",
    )?;
    ensure!(
        ok && log.trim() == format!("linux/amd64 {SHA}"),
        "Toolchain Unavailable · {log}"
    );
    Ok(log)
}
fn path(data: &Path, p: &Project, id: Uuid) -> PathBuf {
    data.join(format!("{}-{id}.json", p.meta.id))
}
pub fn fingerprint(p: &Project) -> String {
    digest(&serde_json::to_vec(p).unwrap())
}
pub fn reports(data: &Path, p: &Project) -> Result<Value> {
    let hash = fingerprint(p);
    let mut out = vec![];
    for e in &p.entities {
        if e.rt.is_empty() && e.antt.is_empty() {
            continue;
        }
        if let Ok(bytes) = read(&path(data, p, e.id), 4 << 20) {
            let mut v: Value = serde_json::from_slice(&bytes)?;
            if v["fingerprint"] != hash || v["tool"] != SHA {
                v["status"] = json!("Outdated")
            }
            out.push(v)
        }
    }
    Ok(json!(out))
}
fn check(e: &Entity, image: &str) -> Result<(&'static str, String)> {
    if e.rt.trim().is_empty() {
        return Ok(("Invalid Specification", "Missing src/lib.rt".into()));
    }
    probe(image)?;
    let dir = tempfile::tempdir()?;
    let root = dir.path();
    fs::create_dir(root.join("src"))?;
    fs::create_dir(root.join("proofs"))?;
    fs::write(root.join("src/lib.rt"), &e.rt)?;
    fs::write(root.join("proofs/Lib.antt"), &e.antt)?;
    fs::write(
        root.join("BUILD.bazel"),
        "load(\"//bazel:rules.bzl\", \"rattle_library\")\nrattle_library(name = \"ecb\")\n",
    )?;
    let name = format!("ecb-{}", Uuid::new_v4());
    let mount = format!(
        "type=bind,src={},dst=/opt/rattle/rattle/ecb,readonly",
        root.display()
    );
    let (ok, log) = run(
        docker().args([
            "run",
            "--rm",
            "--pull=never",
            "--name",
            &name,
            "--network=none",
            "--cap-drop=ALL",
            "--security-opt=no-new-privileges",
            "--pids-limit=512",
            "--memory=16g",
            "--cpus=4",
            "--mount",
            &mount,
            "--workdir=/opt/rattle/rattle",
            "--entrypoint=/usr/bin/bazel",
            image,
            "--batch",
            "build",
            "//ecb:ecb",
        ]),
        900,
        &name,
    )?;
    // Imported contracts may be vacuous. Do not certify a claim from an exit code.
    let status = if !ok {
        "Verification Failed"
    } else if log.to_lowercase().contains("axiom") || e.antt.contains('?') {
        "Proof Incomplete"
    } else {
        "Build succeeded · review proof scope"
    };
    Ok((status, log))
}
pub fn verify(data: &Path, p: &Project, id: Uuid, image: &str) -> Result<Value> {
    let e = p.get(id).context("Unknown entity")?;
    ensure!(!BUSY.swap(true, Ordering::SeqCst), "Busy");
    CANCEL.store(false, Ordering::SeqCst);
    let result = check(e, image);
    BUSY.store(false, Ordering::SeqCst);
    let (status, log) = result.unwrap_or_else(|e| {
        let msg = format!("{e:#}");
        (
            match msg.as_str() {
                "Timeout" => "Timeout",
                "Cancelled" => "Not Checked",
                _ => "Toolchain Unavailable",
            },
            msg,
        )
    });
    let v = json!({"id":id,"status":status,"log":log,"time":now(),"tool":SHA,"image":image,"scope":"//ecb:ecb · one isolated library","assumptions":"Inspect original contracts and axioms in log","fingerprint":fingerprint(p)});
    atomic(&path(data, p, id), &serde_json::to_vec_pretty(&v)?)?;
    Ok(v)
}
