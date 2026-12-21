use crate::{model::*, storage::*};
use anyhow::{Result, ensure};
use base64::{Engine, engine::general_purpose::STANDARD};
use std::{fs, io::Read, path::Path};
pub fn import(root: &Path, path: &Path) -> Result<Entity> {
    let name = path.file_name().unwrap_or_default().to_string_lossy();
    let mut e = Entity::new(&name, "Asset", None);
    let ext = path
        .extension()
        .unwrap_or_default()
        .to_string_lossy()
        .to_ascii_lowercase();
    let ext =
        if ext.len() <= 12 && !ext.is_empty() && ext.bytes().all(|b| b.is_ascii_alphanumeric()) {
            ext.as_str()
        } else {
            "bin"
        };
    let dir = safe(root, "Assets/Files")?;
    fs::create_dir_all(&dir)?;
    ensure!(path.is_file(), "Not a file");
    e.file = format!("Assets/Files/{}.{}", e.id, ext);
    let mut temp = tempfile::NamedTempFile::new_in(dir)?;
    let count = std::io::copy(&mut fs::File::open(path)?.take((2 << 30) + 1), &mut temp)?;
    ensure!(count <= 2 << 30, "Asset exceeds 2 GiB");
    temp.persist_noclobber(safe(root, &e.file)?)?;
    Ok(e)
}
pub fn preview(root: &Path, e: &Entity) -> Result<String> {
    ensure!(
        e.kind == "Asset" && e.file.starts_with("Assets/Files/"),
        "Invalid asset"
    );
    let path = safe(root, &e.file)?;
    let ext = e.file.rsplit('.').next().unwrap_or("");
    let mime = match ext {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "gif" => "image/gif",
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        "flac" => "audio/flac",
        "ogg" => "audio/ogg",
        "mp4" => "video/mp4",
        "webm" => "video/webm",
        "glb" => "model/gltf-binary",
        "obj" => "model/obj",
        "md" | "txt" | "json" | "rt" | "antt" | "rs" | "ts" => "text/plain",
        _ => return Ok(String::new()),
    };
    if path.metadata()?.len() > 32 << 20 {
        return Ok(String::new());
    }
    Ok(format!(
        "data:{mime};base64,{}",
        STANDARD.encode(read(&path, 32 << 20)?)
    ))
}
