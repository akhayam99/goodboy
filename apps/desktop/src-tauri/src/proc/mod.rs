pub(crate) mod cancel;
#[cfg(windows)]
pub(crate) mod console;
#[cfg(test)]
mod contract_tests;
pub(crate) mod detach;
pub(crate) mod engine_helper;
#[cfg(windows)]
pub(crate) mod file_change;
#[cfg(windows)]
pub(crate) mod final_path;
#[cfg(windows)]
pub(crate) mod folder_link;
pub(crate) mod git;
pub(crate) mod git_env;
pub(crate) mod git_head;
pub(crate) mod helper_frames;
#[cfg(windows)]
mod job;
pub(crate) mod kernel;
pub(crate) mod leader_exit;
pub(crate) mod ledger;
#[cfg(unix)]
pub(crate) mod named_pipe;
#[cfg(windows)]
pub(crate) mod native_binary;
pub(crate) mod open;
pub(crate) mod orphan_sweep;
pub(crate) mod ownership;
#[cfg(test)]
pub(crate) mod play;
pub(crate) mod probe;
#[cfg(windows)]
pub(crate) mod process_handle;
pub(crate) mod program;
pub(crate) mod provider_helpers;
pub(crate) mod pty;
pub(crate) mod reap;
pub(crate) mod rename;
#[cfg(unix)]
pub(crate) mod signal;
pub(crate) mod spawn;
#[cfg(windows)]
pub(crate) mod system_memory;
#[cfg(windows)]
pub(crate) mod toolhelp;
pub(crate) mod tree;
#[cfg(windows)]
pub(crate) mod user_sid;
#[cfg(windows)]
mod visible_windows;
#[cfg(windows)]
pub(crate) mod windows_pipe;
