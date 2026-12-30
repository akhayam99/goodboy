#![cfg_attr(not(windows), allow(dead_code))]

use std::ffi::{OsStr, OsString};
use std::path::{Path, PathBuf};

use super::cursor_launcher::{is_cursor_launcher, newest_behind};
use super::npm_launcher::{codex_program_behind, script_behind};
use super::program_search::resolve;

const NOT_FOR_A_BATCH_FILE: [char; 3] = ['\r', '\n', '%'];

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Launch {
    pub program: PathBuf,
    pub args: Vec<OsString>,
}

impl Launch {
    fn of(program: PathBuf) -> Self {
        Self {
            program,
            args: Vec::new(),
        }
    }
}

pub(crate) fn is_batch(path: &Path) -> bool {
    let extension = path.extension().unwrap_or_default();
    extension.eq_ignore_ascii_case("cmd") || extension.eq_ignore_ascii_case("bat")
}

pub(crate) fn refused_batch_arg<'a>(args: impl IntoIterator<Item = &'a OsStr>) -> Option<String> {
    args.into_iter()
        .map(OsStr::to_string_lossy)
        .find(|arg| arg.contains(NOT_FOR_A_BATCH_FILE))
        .map(|arg| arg.into_owned())
}

fn past_the_launcher(launcher: &Path, find_node: &dyn Fn() -> Option<PathBuf>) -> Option<Launch> {
    if !is_batch(launcher) {
        return None;
    }
    if is_cursor_launcher(launcher) {
        let behind = newest_behind(launcher)?;
        return Some(Launch {
            program: behind.node,
            args: vec![behind.script.into_os_string()],
        });
    }
    let script = script_behind(launcher)?;
    if let Some(program) = codex_program_behind(&script) {
        return Some(Launch::of(program));
    }
    let program = Some(launcher.with_file_name("node.exe"))
        .filter(|node| node.is_file())
        .or_else(find_node)?;
    Some(Launch {
        program,
        args: vec![script.into_os_string()],
    })
}

pub(crate) fn plan_resolved(found: PathBuf, find_node: &dyn Fn() -> Option<PathBuf>) -> Launch {
    past_the_launcher(&found, find_node).unwrap_or_else(|| Launch::of(found))
}

pub(crate) fn plan(name: &str, env: &[(OsString, OsString)]) -> Option<Launch> {
    let found = resolve(name, env)?;
    Some(plan_resolved(found, &|| resolve("node", env)))
}
