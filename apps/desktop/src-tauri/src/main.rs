#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    goodboy_desktop_lib::keep_libraries_to_the_system();
    if let Some(code) = goodboy_desktop_lib::run_query_cli() {
        std::process::exit(code);
    }
    goodboy_desktop_lib::run();
}
