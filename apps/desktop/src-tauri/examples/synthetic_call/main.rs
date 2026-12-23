#[cfg(target_os = "macos")]
#[path = "../../src/platform/audio_process.rs"]
mod audio_process;
#[cfg(target_os = "macos")]
mod bundle;
#[cfg(target_os = "macos")]
mod check;
#[cfg(target_os = "macos")]
mod child;
#[cfg(target_os = "macos")]
#[path = "../../src/platform/process_owner.rs"]
mod process_owner;
#[cfg(target_os = "macos")]
mod tone;

#[cfg(target_os = "macos")]
fn main() {
    let mode = std::env::args().nth(1);
    match mode.as_deref() {
        Some("tone") => child::run(),
        _ => std::process::exit(check::run()),
    }
}

#[cfg(not(target_os = "macos"))]
fn main() {
    eprintln!("synthetic_call reads macOS audio processes and runs on macOS only");
}
