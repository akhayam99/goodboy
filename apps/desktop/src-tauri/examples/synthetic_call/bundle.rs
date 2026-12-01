use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

const EXECUTABLE: &str = "synthetic_call";

fn plist_of(id: &str) -> String {
    format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
<key>CFBundleIdentifier</key><string>{id}</string>
<key>CFBundleExecutable</key><string>{EXECUTABLE}</string>
<key>CFBundleName</key><string>SyntheticCall</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>NSMicrophoneUsageDescription</key><string>Synthetic call for a dev check</string>
</dict>
</plist>
"#
    )
}

pub fn make(dir: &Path, id: &str) -> Option<PathBuf> {
    let app = dir.join("SyntheticCall.app");
    let macos = app.join("Contents/MacOS");
    std::fs::create_dir_all(&macos).ok()?;
    std::fs::write(app.join("Contents/Info.plist"), plist_of(id)).ok()?;
    let exe = macos.join(EXECUTABLE);
    std::fs::copy(std::env::current_exe().ok()?, &exe).ok()?;
    Command::new("codesign")
        .args(["--force", "--sign", "-"])
        .arg(&app)
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .ok()?;
    Some(exe)
}
