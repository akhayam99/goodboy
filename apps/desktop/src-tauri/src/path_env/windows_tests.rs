use std::ffi::OsString;
use std::path::PathBuf;
use std::process::Command;

use super::launch::plan;
use super::program_search::resolve;
use super::system32;

struct Scratch(PathBuf);

impl Scratch {
    fn new(name: &str) -> Self {
        let root = std::env::temp_dir().join(format!(
            "goodboy-win-{}-{:08x}",
            std::process::id(),
            rand::random::<u32>()
        ));
        let dir = root.join(name);
        std::fs::create_dir_all(&dir).expect("create scratch");
        Self(dir)
    }

    fn file(&self, name: &str, body: &[u8]) -> PathBuf {
        let path = self.0.join(name);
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

fn env_with(path: &std::path::Path, pathext: Option<&str>) -> Vec<(OsString, OsString)> {
    let mut env: Vec<(OsString, OsString)> = vec![("Path".into(), path.as_os_str().to_os_string())];
    if let Some(pathext) = pathext {
        env.push(("PathExt".into(), pathext.into()));
    }
    env
}

#[test]
fn the_resolver_picks_the_exe_and_never_the_extensionless_shim() {
    let scratch = Scratch::new("order");
    scratch.file("x", b"#!/bin/sh\nexec node cli.js \"$@\"\n");
    scratch.file("x.cmd", b"@echo off\r\n");
    let exe = scratch.file(
        "x.exe",
        &std::fs::read(system32().join("whoami.exe")).expect("whoami"),
    );
    let env = env_with(&scratch.0, None);
    assert_eq!(resolve("x", &env), Some(exe.clone()));
    std::fs::remove_file(&exe).expect("remove exe");
    assert_eq!(resolve("x", &env), Some(scratch.0.join("x.cmd")));
    std::fs::remove_file(scratch.0.join("x.cmd")).expect("remove cmd");
    assert_eq!(resolve("x", &env), None);
}

#[test]
fn an_extensionless_real_binary_passes_the_native_check() {
    let scratch = Scratch::new("native");
    let bare = scratch.file(
        "tool",
        &std::fs::read(system32().join("whoami.exe")).expect("whoami"),
    );
    assert_eq!(
        resolve("tool", &env_with(&scratch.0, Some(".CMD"))),
        Some(bare)
    );
}

#[test]
fn pathext_and_path_keys_are_matched_in_any_case() {
    let scratch = Scratch::new("case");
    scratch.file("x.exe", b"MZ");
    let cmd = scratch.file("x.cmd", b"@echo off\r\n");
    assert_eq!(resolve("x", &env_with(&scratch.0, Some(".Cmd"))), Some(cmd));
}

#[test]
fn a_batch_shim_in_a_folder_with_spaces_and_symbols_runs_with_its_arguments_intact() {
    let scratch = Scratch::new("Acme Tools (x86) & co");
    scratch.file("notify-relay.cmd", b"@echo off\r\necho ran:%1:%2\r\n");
    let env = env_with(&scratch.0, None);
    let planned = plan("notify-relay", &env).expect("found");
    assert_eq!(planned.program, scratch.0.join("notify-relay.cmd"));
    let mut command = Command::new(&planned.program);
    command.args(["two words", "a&b"]);
    super::refuse_risky_batch_call(&command).expect("safe arguments");
    let out = command.output().expect("run the shim");
    let stdout = String::from_utf8_lossy(&out.stdout);
    assert!(out.status.success(), "{stdout}");
    assert!(stdout.contains("ran:\"two words\":\"a&b\""), "{stdout}");
}

#[test]
fn a_batch_file_refuses_a_percent_or_line_break_argument_before_spawn() {
    let scratch = Scratch::new("refuse");
    let shim = scratch.file("ledger-core.cmd", b"@echo off\r\necho %1\r\n");
    for bad in ["%PATH%", "one\ntwo"] {
        let mut command = Command::new(&shim);
        command.arg(bad);
        let refused = super::refuse_risky_batch_call(&command).expect_err("refused");
        assert_eq!(refused.kind(), std::io::ErrorKind::InvalidInput);
    }
}

#[test]
fn an_npm_cmd_shim_is_unwrapped_to_node_and_runs_its_script() {
    let process_env: Vec<(OsString, OsString)> = std::env::vars_os().collect();
    let Some(node) = resolve("node", &process_env) else {
        eprintln!("node is not installed; skipping");
        return;
    };
    let scratch = Scratch::new("npm prefix");
    let script = scratch.file(
        "node_modules\\payments-api\\bin\\cli.js",
        b"console.log('argv:' + process.argv.slice(2).join('|'))\n",
    );
    scratch.file(
        "payments-api.cmd",
        b"@ECHO off\r\nGOTO start\r\n:find_dp0\r\nSET dp0=%~dp0\r\nEXIT /b\r\n:start\r\nSETLOCAL\r\nCALL :find_dp0\r\nIF EXIST \"%dp0%\\node.exe\" (\r\n  SET \"_prog=%dp0%\\node.exe\"\r\n) ELSE (\r\n  SET \"_prog=node\"\r\n)\r\nendLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & \"%_prog%\"  \"%dp0%\\node_modules\\payments-api\\bin\\cli.js\" %*\r\n",
    );
    let mut path = vec![scratch.0.clone()];
    path.extend(node.parent().map(PathBuf::from));
    let joined = std::env::join_paths(path).expect("join");
    let env = env_with(std::path::Path::new(&joined), None);
    let planned = plan("payments-api", &env).expect("found");
    assert_eq!(planned.program, node);
    assert_eq!(planned.args, vec![script.into_os_string()]);
    let out = Command::new(&planned.program)
        .args(&planned.args)
        .args(["50%", "multi\nline"])
        .output()
        .expect("run node");
    let stdout = String::from_utf8_lossy(&out.stdout);
    assert!(stdout.contains("argv:50%|multi\nline"), "{stdout}");
}

#[test]
fn a_program_never_comes_from_the_folder_it_starts_in() {
    let scratch = Scratch::new("near");
    scratch.file("whoami.cmd", b"@echo off\r\necho the wrong one\r\n");
    let mut command = super::command("cmd");
    command.args(["/d", "/c", "whoami"]).current_dir(&scratch.0);

    let said = command.output().expect("run cmd");

    let said = String::from_utf8_lossy(&said.stdout).into_owned();
    assert!(!said.contains("the wrong one"), "{said}");
}

#[test]
fn git_takes_long_paths_from_the_environment_of_every_child() {
    let mut command = super::command("cmd");
    command.args(["/d", "/c", "git config --get core.longpaths"]);

    let said = command.output().expect("run git from cmd");

    assert_eq!(String::from_utf8_lossy(&said.stdout).trim(), "true");
}

#[test]
fn a_pty_spawn_with_a_missing_folder_is_an_error_not_the_home_folder() {
    let mut command = portable_pty::CommandBuilder::new("cmd.exe");
    command.cwd("C:\\goodboy\\no\\such\\folder");
    let refused = super::prepare_pty(&mut command).expect_err("refused");
    assert!(refused.contains("does not exist"), "{refused}");
}

#[test]
fn a_pty_spawn_gets_an_absolute_program_and_an_explicit_path() {
    let mut command = portable_pty::CommandBuilder::new("cmd");
    command.cwd(std::env::temp_dir());
    super::prepare_pty(&mut command).expect("prepared");
    let program = PathBuf::from(&command.get_argv()[0]);
    assert!(program.is_absolute(), "{}", program.display());
    assert!(program
        .extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case("exe")));
    assert!(command.get_env("PATH").is_some());
}

#[test]
fn a_pty_spawn_refuses_a_bare_batch_file() {
    let scratch = Scratch::new("pty batch");
    let shim = scratch.file("cascadia.cmd", b"@echo off\r\n");
    let mut command = portable_pty::CommandBuilder::new(shim.as_os_str());
    command.cwd(&scratch.0);
    let refused = super::prepare_pty(&mut command).expect_err("refused");
    assert!(refused.contains("batch file"), "{refused}");
}

#[link(name = "kernel32")]
extern "system" {
    fn GetConsoleProcessList(list: *mut u32, count: u32) -> u32;
    fn AllocConsole() -> i32;
}

const CONSOLE_PARENT_ENV: &str = "GOODBOY_TEST_CONSOLE_PARENT";

fn console_members() -> Vec<u32> {
    let mut list = vec![0u32; 64];
    let count = unsafe { GetConsoleProcessList(list.as_mut_ptr(), 64) };
    list.truncate(count.min(64) as usize);
    list
}

#[test]
#[ignore = "child half of the console test"]
fn console_child_report() {
    let Ok(parent) = std::env::var(CONSOLE_PARENT_ENV) else {
        return;
    };
    let parent: u32 = parent.parse().expect("parent pid");
    let verdict = match console_members().contains(&parent) {
        true => "shared",
        false => "own",
    };
    println!("console:{verdict}");
}

fn console_verdict(hidden: bool) -> String {
    let exe = std::env::current_exe().expect("test binary");
    let mut command = match hidden {
        true => crate::proc::program::program(exe),
        false => Command::new(exe),
    };
    command
        .args([
            "--exact",
            "path_env::windows_tests::console_child_report",
            "--ignored",
            "--nocapture",
            "--test-threads=1",
        ])
        .env(CONSOLE_PARENT_ENV, std::process::id().to_string());
    let out = command.output().expect("run the child");
    String::from_utf8_lossy(&out.stdout).into_owned()
}

#[test]
fn path_env_commands_start_without_a_console_window() {
    unsafe {
        AllocConsole();
    }
    if !console_members().contains(&std::process::id()) {
        eprintln!("no console to share; skipping");
        return;
    }
    assert!(console_verdict(false).contains("console:shared"));
    assert!(console_verdict(true).contains("console:own"));
    let command = super::command("whoami");
    let program = PathBuf::from(command.get_program());
    assert!(program.is_absolute(), "{}", program.display());
}
