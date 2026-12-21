#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod analysis;
mod assets;
mod commands;
mod demo;
mod export;
mod mcp;
mod model;
mod rattle;
mod storage;
#[cfg(test)]
mod tests;
fn main() {
    let args: Vec<_> = std::env::args_os().collect();
    if args.len() == 3 && args[1] == "--mcp" {
        if let Err(e) = mcp::run(std::path::Path::new(&args[2])) {
            eprintln!("{e:#}");
            std::process::exit(1)
        }
        return;
    }
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![commands::request, rattle::cancel])
        .run(tauri::generate_context!())
        .expect("ECB runtime failed")
}
