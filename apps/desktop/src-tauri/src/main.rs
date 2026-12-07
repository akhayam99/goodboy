#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    #[cfg(windows)]
    if let Some(code) = goodboy_desktop_lib::run_launch_smoke() {
        std::process::exit(code);
    }
    if let Some(code) = goodboy_desktop_lib::run_query_cli() {
        std::process::exit(code);
    }
    goodboy_desktop_lib::run();
}
