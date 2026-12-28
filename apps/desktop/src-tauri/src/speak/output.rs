#![cfg_attr(not(target_os = "macos"), allow(dead_code))]

use std::sync::Arc;

use super::player::Player;

#[cfg(target_os = "macos")]
pub(crate) mod system;

pub(crate) const NO_DEVICE: &str = "no_output_device";
pub(crate) const DEVICE_FAILED: &str = "output_failed";

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct DeviceFault {
    pub reason: &'static str,
    pub message: String,
}

pub(crate) trait Opened: Send {
    fn device(&self) -> &str;
}

pub(crate) type Lost = Box<dyn Fn() + Send + Sync>;

pub(crate) trait Output: Send {
    fn default_device(&self) -> Option<String>;

    fn is_on_speakers(&self) -> bool;

    fn open(&self, player: Arc<Player>, on_lost: Lost) -> Result<Box<dyn Opened>, DeviceFault>;
}

#[cfg(not(target_os = "macos"))]
pub(crate) struct NoOutput;

#[cfg(not(target_os = "macos"))]
impl Output for NoOutput {
    fn default_device(&self) -> Option<String> {
        None
    }

    fn is_on_speakers(&self) -> bool {
        false
    }

    fn open(&self, _player: Arc<Player>, _on_lost: Lost) -> Result<Box<dyn Opened>, DeviceFault> {
        Err(DeviceFault {
            reason: NO_DEVICE,
            message: "this system has no sound output for the reply voice".to_string(),
        })
    }
}
