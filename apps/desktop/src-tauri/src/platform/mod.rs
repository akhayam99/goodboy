#[cfg(target_os = "macos")]
pub(crate) mod app_name;
#[cfg(target_os = "macos")]
pub(crate) mod audio_mic;
#[cfg(target_os = "macos")]
pub(crate) mod audio_output;
#[cfg(target_os = "macos")]
pub(crate) mod audio_permission;
#[cfg(target_os = "macos")]
#[allow(dead_code)]
pub(crate) mod audio_process;
#[cfg(target_os = "macos")]
pub(crate) mod audio_system;
#[cfg(windows)]
pub(crate) mod browser_keys;
#[cfg(target_os = "macos")]
pub(crate) mod composed_text;
#[cfg(target_os = "macos")]
pub(crate) mod contacts;
#[cfg(windows)]
pub(crate) mod disk_space;
#[cfg(target_os = "macos")]
pub(crate) mod dns_sd;
#[cfg(target_os = "macos")]
pub(crate) mod event_kit;
pub(crate) mod fn_hold;
pub(crate) mod interface_addresses;
#[cfg(target_os = "macos")]
pub(crate) mod key_monitor;
#[cfg(windows)]
pub(crate) mod library_search;
pub(crate) mod one_app;
#[cfg(target_os = "macos")]
pub(crate) mod passkey_enclave;
#[cfg(target_os = "macos")]
pub(crate) mod passkey_handler;
#[cfg(target_os = "macos")]
pub(crate) mod person_press;
#[cfg(target_os = "macos")]
pub(crate) mod process_owner;
#[cfg(target_os = "macos")]
pub(crate) mod public_suffix;
#[cfg(target_os = "macos")]
pub(crate) mod quiet_window;
pub(crate) mod web_act;
pub(crate) mod web_chooser;
pub(crate) mod web_corners;
pub(crate) mod web_history;
pub(crate) mod web_inspect;
#[cfg(target_os = "macos")]
pub(crate) mod web_popup;
#[cfg(target_os = "macos")]
pub(crate) mod web_punctuation;
#[cfg(target_os = "macos")]
pub(crate) mod web_site_data;
#[cfg(target_os = "macos")]
pub(crate) mod web_snapshot;
pub(crate) mod web_text;
pub(crate) mod web_url;
pub(crate) mod web_user_agent;
#[cfg(windows)]
pub(crate) mod windows_registry;
#[cfg(windows)]
pub(crate) mod windows_version;
