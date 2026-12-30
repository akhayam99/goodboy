#[cfg(windows)]
#[path = "one_app/windows.rs"]
mod system;
#[cfg(not(windows))]
#[path = "one_app/elsewhere.rs"]
mod system;

pub(crate) use system::{take, Place};
