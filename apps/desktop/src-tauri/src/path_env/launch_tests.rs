use std::ffi::OsString;
use std::path::{Path, PathBuf};

use super::install_dirs::windows_install_dirs;
use super::launch::{is_batch, plan_resolved, refused_batch_arg, Launch};
use super::npm_launcher::{codex_program_behind, script_behind};
use super::program_search::{env_value, extensions_of, resolve_in};

struct Scratch(PathBuf);

impl Scratch {
    fn new(tag: &str) -> Self {
        let root = std::env::temp_dir().join(format!(
            "goodboy-launch-{}-{tag}-{:08x}",
            std::process::id(),
            rand::random::<u32>()
        ));
        std::fs::create_dir_all(&root).expect("create scratch");
        Self(root)
    }

    fn file(&self, relative: &str, body: &str) -> PathBuf {
        let path = relative
            .split('/')
            .fold(self.0.clone(), |path, part| path.join(part));
        std::fs::create_dir_all(path.parent().expect("parent")).expect("create parent");
        std::fs::write(&path, body).expect("write file");
        path
    }
}

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

const SH_SHIM: &str = "#!/bin/sh\nexec node \"$basedir/node_modules/fake-cli/bin/cli.js\" \"$@\"\n";

fn npm_cmd_shim(script: &str) -> String {
    format!(
        "@ECHO off\r\nGOTO start\r\n:find_dp0\r\nSET dp0=%~dp0\r\nEXIT /b\r\n:start\r\nSETLOCAL\r\nCALL :find_dp0\r\n\r\nIF EXIST \"%dp0%\\node.exe\" (\r\n  SET \"_prog=%dp0%\\node.exe\"\r\n) ELSE (\r\n  SET \"_prog=node\"\r\n  SET PATHEXT=%PATHEXT:;.JS;=;%\r\n)\r\n\r\nendLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & \"%_prog%\"  \"%dp0%\\{script}\" %*\r\n"
    )
}

fn never_native(_path: &Path) -> bool {
    false
}

fn default_exts() -> Vec<String> {
    extensions_of(None)
}

#[test]
fn the_default_pathext_tries_exe_before_cmd() {
    assert_eq!(default_exts(), [".com", ".exe", ".bat", ".cmd"]);
}

#[test]
fn pathext_is_read_case_insensitively_and_cleaned() {
    let env: Vec<(OsString, OsString)> = vec![
        ("Path".into(), "C:\\tools".into()),
        ("PathExt".into(), " .Cmd ; ;exe;.EXE;.cmd".into()),
    ];
    let pathext = env_value(&env, "PATHEXT");
    assert_eq!(extensions_of(pathext.as_deref()), [".cmd", ".exe"]);
    assert_eq!(
        env_value(&env, "PATH").as_deref(),
        Some(std::ffi::OsStr::new("C:\\tools"))
    );
}

#[test]
fn the_exe_wins_over_the_cmd_and_the_extensionless_shim_in_one_folder() {
    let scratch = Scratch::new("order");
    scratch.file("bin/x", SH_SHIM);
    scratch.file("bin/x.cmd", "@echo off\r\n");
    let exe = scratch.file("bin/x.exe", "MZ");
    let dirs = [scratch.0.join("bin")];
    assert_eq!(
        resolve_in("x", &dirs, &default_exts(), &never_native),
        Some(exe)
    );
}

#[test]
fn an_extensionless_shim_is_never_picked_when_it_is_not_a_native_binary() {
    let scratch = Scratch::new("bare");
    scratch.file("bin/x", SH_SHIM);
    let dirs = [scratch.0.join("bin")];
    assert_eq!(resolve_in("x", &dirs, &default_exts(), &never_native), None);
    let bare = scratch.0.join("bin").join("x");
    assert_eq!(
        resolve_in("x", &dirs, &default_exts(), &|path| path == bare),
        Some(bare.clone())
    );
}

#[test]
fn a_folder_named_like_the_binary_never_matches() {
    let scratch = Scratch::new("dir");
    std::fs::create_dir_all(scratch.0.join("bin").join("x.exe")).expect("dir");
    std::fs::create_dir_all(scratch.0.join("bin").join("x")).expect("dir");
    let later = scratch.file("later/x.cmd", "@echo off\r\n");
    let dirs = [scratch.0.join("bin"), scratch.0.join("later")];
    assert_eq!(
        resolve_in("x", &dirs, &default_exts(), &|_| true),
        Some(later)
    );
}

#[test]
fn a_name_with_a_known_extension_is_looked_up_as_is() {
    let scratch = Scratch::new("ext");
    let cmd = scratch.file("bin/tool.cmd", "@echo off\r\n");
    let dirs = [scratch.0.join("bin")];
    assert_eq!(
        resolve_in("tool.cmd", &dirs, &default_exts(), &never_native),
        Some(cmd.clone())
    );
    let absolute = cmd.with_extension("");
    assert_eq!(
        resolve_in(
            &absolute.to_string_lossy(),
            &[],
            &default_exts(),
            &never_native
        ),
        Some(cmd)
    );
}

#[test]
fn an_npm_cmd_shim_is_parsed_to_its_script() {
    let scratch = Scratch::new("shim");
    let script = scratch.file("npm/node_modules/fake-cli/bin/cli.js", "");
    let shim = scratch.file(
        "npm/fake.cmd",
        &npm_cmd_shim("node_modules\\fake-cli\\bin\\cli.js"),
    );
    assert_eq!(script_behind(&shim), Some(script));
}

#[test]
fn a_shim_pointing_outside_its_folder_or_at_a_missing_script_is_not_unwrapped() {
    let scratch = Scratch::new("escape");
    scratch.file("outside.js", "");
    let escaping = scratch.file("npm/up.cmd", &npm_cmd_shim("..\\outside.js"));
    let missing = scratch.file("npm/gone.cmd", &npm_cmd_shim("node_modules\\gone\\cli.js"));
    let variable = scratch.file("npm/var.cmd", &npm_cmd_shim("%HOME%\\cli.js"));
    assert_eq!(script_behind(&escaping), None);
    assert_eq!(script_behind(&missing), None);
    assert_eq!(script_behind(&variable), None);
}

#[test]
fn an_npm_shim_runs_its_script_with_node_directly() {
    let scratch = Scratch::new("plan");
    let script = scratch.file("npm/node_modules/fake-cli/bin/cli.js", "");
    let shim = scratch.file(
        "npm/fake.cmd",
        &npm_cmd_shim("node_modules\\fake-cli\\bin\\cli.js"),
    );
    let node = PathBuf::from("C:\\nodejs\\node.exe");
    let planned = plan_resolved(shim.clone(), &|| Some(node.clone()));
    assert_eq!(
        planned,
        Launch {
            program: node,
            args: vec![script.clone().into_os_string()],
        }
    );
    let local_node = scratch.file("npm/node.exe", "MZ");
    let planned = plan_resolved(shim, &|| None);
    assert_eq!(planned.program, local_node);
    assert_eq!(planned.args, vec![script.into_os_string()]);
}

#[test]
fn an_unknown_batch_file_or_a_missing_node_keeps_the_batch_file() {
    let scratch = Scratch::new("unknown");
    let plain = scratch.file("bin/build.cmd", "@echo off\r\necho hi\r\n");
    assert_eq!(plan_resolved(plain.clone(), &|| None).program, plain);
    scratch.file("npm/node_modules/fake-cli/bin/cli.js", "");
    let shim = scratch.file(
        "npm/fake.cmd",
        &npm_cmd_shim("node_modules\\fake-cli\\bin\\cli.js"),
    );
    assert_eq!(plan_resolved(shim.clone(), &|| None).program, shim);
}

#[test]
fn a_native_binary_is_launched_as_found() {
    let exe = PathBuf::from("C:\\Users\\acme\\.local\\bin\\claude.exe");
    assert_eq!(
        plan_resolved(exe.clone(), &|| None),
        Launch {
            program: exe,
            args: Vec::new(),
        }
    );
}

fn codex_triple() -> (&'static str, &'static str) {
    if cfg!(target_arch = "aarch64") {
        return ("aarch64-pc-windows-msvc", "codex-win32-arm64");
    }
    ("x86_64-pc-windows-msvc", "codex-win32-x64")
}

#[test]
fn the_codex_shim_runs_the_vendored_codex_binary() {
    let scratch = Scratch::new("codex");
    let (triple, platform) = codex_triple();
    scratch.file("npm/node_modules/@openai/codex/bin/codex.js", "");
    let native = scratch.file(
        &format!("npm/node_modules/@openai/{platform}/vendor/{triple}/codex/codex.exe"),
        "MZ",
    );
    let shim = scratch.file(
        "npm/codex.cmd",
        &npm_cmd_shim("node_modules\\@openai\\codex\\bin\\codex.js"),
    );
    assert_eq!(
        plan_resolved(shim, &|| Some(PathBuf::from("node.exe"))),
        Launch {
            program: native,
            args: Vec::new(),
        }
    );
}

#[test]
fn the_codex_shim_falls_back_to_node_when_no_vendored_binary_exists() {
    let scratch = Scratch::new("codex-node");
    let launcher = scratch.file("npm/node_modules/@openai/codex/bin/codex.js", "");
    assert_eq!(codex_program_behind(&launcher), None);
    let shim = scratch.file(
        "npm/codex.cmd",
        &npm_cmd_shim("node_modules\\@openai\\codex\\bin\\codex.js"),
    );
    let node = PathBuf::from("node.exe");
    assert_eq!(
        plan_resolved(shim, &|| Some(node.clone())).args,
        vec![launcher.into_os_string()]
    );
}

#[test]
fn batch_files_refuse_line_breaks_and_percent_signs() {
    assert!(is_batch(Path::new("C:\\npm\\gemini.CMD")));
    assert!(is_batch(Path::new("run.bat")));
    assert!(!is_batch(Path::new("claude.exe")));
    let safe: [&std::ffi::OsStr; 2] = ["--model".as_ref(), "a b & c".as_ref()];
    assert_eq!(refused_batch_arg(safe), None);
    for bad in ["50%", "line\nbreak", "carriage\rreturn"] {
        let args: [&std::ffi::OsStr; 1] = [bad.as_ref()];
        assert_eq!(refused_batch_arg(args).as_deref(), Some(bad));
    }
}

#[test]
fn windows_install_dirs_cover_the_managers_git_and_every_agent() {
    let vars = [
        ("APPDATA", "C:\\Users\\acme\\AppData\\Roaming"),
        ("LOCALAPPDATA", "C:\\Users\\acme\\AppData\\Local"),
        ("USERPROFILE", "C:\\Users\\acme"),
        ("ProgramFiles", "C:\\Program Files"),
        ("ProgramW6432", "C:\\Program Files"),
    ];
    let lookup = |name: &str| {
        vars.iter()
            .find(|(key, _)| *key == name)
            .map(|(_, value)| value.to_string())
    };
    let dirs: Vec<PathBuf> = windows_install_dirs(&lookup, Some(PathBuf::from("D:\\npm-prefix")));
    let roaming = PathBuf::from("C:\\Users\\acme\\AppData\\Roaming");
    let local = PathBuf::from("C:\\Users\\acme\\AppData\\Local");
    let home = PathBuf::from("C:\\Users\\acme");
    let program_files = PathBuf::from("C:\\Program Files");
    let expected = [
        PathBuf::from("D:\\npm-prefix"),
        roaming.join("npm"),
        home.join(".local").join("bin"),
        local.join("Programs"),
        program_files.join("Git").join("cmd"),
        program_files.join("Git").join("bin"),
        local.join("Programs").join("Git").join("cmd"),
        program_files.join("GitHub CLI"),
        local.join("Volta").join("bin"),
        program_files.join("Volta"),
        home.join("scoop").join("shims"),
        local
            .join("Programs")
            .join("OpenAI")
            .join("Codex")
            .join("bin"),
        local.join("cursor-agent"),
        local.join("agy").join("bin"),
        local.join("GitHubCopilotCLI"),
        local.join("Kiro-Cli"),
        local.join("Microsoft").join("WinGet").join("Links"),
        home.join(".grok").join("bin"),
        home.join(".kimi-code").join("bin"),
        home.join("bin"),
    ];
    for dir in expected {
        assert!(dirs.contains(&dir), "missing {}", dir.display());
    }
    assert_eq!(dirs[0], PathBuf::from("D:\\npm-prefix"));
}

#[cfg(unix)]
#[test]
fn a_tool_from_npm_is_told_by_where_its_link_ends() {
    let root = std::env::temp_dir().join(format!("goodboy-from-npm-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&root);
    let package = root.join("lib/node_modules/@openai/codex/bin");
    std::fs::create_dir_all(&package).unwrap();
    std::fs::create_dir_all(root.join("bin")).unwrap();
    std::fs::write(package.join("codex.js"), "").unwrap();
    std::fs::write(root.join("bin/claude"), "").unwrap();
    std::os::unix::fs::symlink(package.join("codex.js"), root.join("bin/codex")).unwrap();

    assert!(super::is_from_npm(&root.join("bin/codex")));
    assert!(!super::is_from_npm(&root.join("bin/claude")));
    assert!(!super::is_from_npm(&root.join("bin/gone")));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_tool_from_npm_is_told_by_what_its_windows_launcher_starts() {
    let root = std::env::temp_dir().join(format!("goodboy-npm-cmd-{}", crate::util::uuid_v4()));
    let package = root
        .join("node_modules")
        .join("@openai")
        .join("codex")
        .join("bin");
    std::fs::create_dir_all(&package).unwrap();
    std::fs::write(package.join("codex.js"), "").unwrap();
    std::fs::write(
        root.join("codex.cmd"),
        "@\"%~dp0\\node.exe\" \"%~dp0\\node_modules\\@openai\\codex\\bin\\codex.js\" %*\r\n",
    )
    .unwrap();
    std::fs::write(root.join("junie.cmd"), "@echo off\r\n").unwrap();

    assert!(super::is_from_npm(&root.join("codex.cmd")));
    assert!(!super::is_from_npm(&root.join("junie.cmd")));
    std::fs::remove_dir_all(root).unwrap();
}
