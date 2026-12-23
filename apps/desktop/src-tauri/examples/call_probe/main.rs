#[cfg(target_os = "macos")]
#[path = "../../src/platform/audio_process.rs"]
mod audio_process;
#[cfg(target_os = "macos")]
mod guide;
#[cfg(target_os = "macos")]
mod probe;
#[cfg(target_os = "macos")]
#[path = "../../src/platform/process_owner.rs"]
mod process_owner;
#[cfg(target_os = "macos")]
mod report;
#[cfg(target_os = "macos")]
mod speaker;
#[cfg(target_os = "macos")]
mod summary;
#[cfg(target_os = "macos")]
mod verdict;

#[cfg(target_os = "macos")]
fn main() {
    probe::run();
}

#[cfg(not(target_os = "macos"))]
fn main() {
    eprintln!("call_probe reads macOS audio processes and runs on macOS only");
}
