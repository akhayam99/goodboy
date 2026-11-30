use std::path::PathBuf;
use std::process::Command;

fn clang_runtime_dir() -> Option<PathBuf> {
    let output = Command::new("clang")
        .arg("--print-resource-dir")
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }
    let resource_dir = String::from_utf8(output.stdout).ok()?;
    let dir = PathBuf::from(resource_dir.trim())
        .join("lib")
        .join("darwin");
    if !dir.join("libclang_rt.osx.a").is_file() {
        return None;
    }
    Some(dir)
}

fn main() {
    println!("cargo:rerun-if-changed=build.rs");
    let is_macos = std::env::var("CARGO_CFG_TARGET_OS").is_ok_and(|os| os == "macos");
    if !is_macos {
        return;
    }
    let Some(dir) = clang_runtime_dir() else {
        println!("cargo:warning=clang runtime not found, availability checks may fail to link");
        return;
    };
    println!("cargo:rustc-link-search=native={}", dir.display());
    println!("cargo:rustc-link-lib=static=clang_rt.osx");
}
