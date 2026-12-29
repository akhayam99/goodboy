use crate::util::MessageError;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::OnceLock;
use thiserror::Error;

const DEFAULT_EDITOR: &str = "code";

const KNOWN_EDITORS: &[(&str, &str)] = &[
    ("code", "VS Code"),
    ("cursor", "Cursor"),
    ("webstorm", "WebStorm"),
    ("idea", "IntelliJ IDEA"),
    ("pycharm", "PyCharm"),
    ("goland", "GoLand"),
    ("rustrover", "RustRover"),
    ("phpstorm", "PhpStorm"),
    ("rider", "Rider"),
    ("clion", "CLion"),
    ("rubymine", "RubyMine"),
    ("zed", "Zed"),
    ("subl", "Sublime Text"),
    ("vim", "Vim"),
    ("nvim", "Neovim"),
];

#[derive(Debug, Clone, serde::Serialize)]
pub struct DetectedEditor {
    pub binary: String,
    pub label: String,
}

static DETECTED_EDITORS: OnceLock<Vec<DetectedEditor>> = OnceLock::new();

fn detect_editors_inner() -> Vec<DetectedEditor> {
    KNOWN_EDITORS
        .iter()
        .filter_map(|(binary, label)| {
            crate::path_env::which(binary).map(|_| DetectedEditor {
                binary: binary.to_string(),
                label: label.to_string(),
            })
        })
        .collect()
}

#[tauri::command(async)]
pub fn detect_editors() -> Vec<DetectedEditor> {
    DETECTED_EDITORS.get_or_init(detect_editors_inner).clone()
}

#[derive(Debug, Error)]
pub enum EditorError {
    #[error("editor binary '{0}' not found in PATH")]
    NotFound(String),
    #[error("failed to spawn editor '{binary}': {source}")]
    Spawn {
        binary: String,
        #[source]
        source: std::io::Error,
    },
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error("unknown editor '{0}'")]
    Unknown(String),
    #[error("'{0}' is outside the workspace")]
    OutsideWorkspace(String),
}

impl EditorError {
    pub(crate) fn kind(&self) -> &'static str {
        match self {
            EditorError::Unknown(_) => "editor_unknown",
            EditorError::OutsideWorkspace(_) => "editor_outside_workspace",
            EditorError::NotFound(_) => "editor_missing",
            EditorError::Spawn { .. } => "spawn",
            EditorError::Io(_) => "io",
        }
    }
}

crate::util::impl_error_serialize!(EditorError);

fn resolve_editor(editor: Option<String>) -> Result<&'static str, EditorError> {
    let Some(requested) = editor else {
        return Ok(DEFAULT_EDITOR);
    };
    KNOWN_EDITORS
        .iter()
        .find(|(binary, _)| *binary == requested)
        .map(|(binary, _)| *binary)
        .ok_or(EditorError::Unknown(requested))
}

#[tauri::command]
pub async fn open_in_editor(path: String, editor: Option<String>) -> Result<(), EditorError> {
    tauri::async_runtime::spawn_blocking(move || open_in_editor_blocking(path, editor))
        .await
        .map_err(|e| EditorError::Io(std::io::Error::other(e.to_string())))?
}

pub(crate) fn open_in_editor_blocking(
    path: String,
    editor: Option<String>,
) -> Result<(), EditorError> {
    let binary = resolve_editor(editor)?.to_string();

    let abs_path = std::fs::canonicalize(&path)?;

    let mut cmd = crate::path_env::command(&binary);
    if binary == "cursor" || binary == "code" {
        cmd.arg("--new-window");
    }
    cmd.arg("--").arg(&abs_path);

    match cmd.spawn() {
        Ok(child) => {
            crate::proc::detach::detach(child);
            Ok(())
        }
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => {
            Err(EditorError::NotFound(binary))
        }
        Err(source) => Err(EditorError::Spawn { binary, source }),
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum LineStyle {
    GotoFlag,
    ColonSuffix,
    LineFlag,
    PathOnly,
}

const EDITOR_LINE_STYLES: &[(&str, LineStyle)] = &[
    ("code", LineStyle::GotoFlag),
    ("cursor", LineStyle::GotoFlag),
    ("zed", LineStyle::ColonSuffix),
    ("subl", LineStyle::ColonSuffix),
    ("webstorm", LineStyle::LineFlag),
    ("idea", LineStyle::LineFlag),
    ("pycharm", LineStyle::LineFlag),
    ("goland", LineStyle::LineFlag),
    ("rustrover", LineStyle::LineFlag),
    ("phpstorm", LineStyle::LineFlag),
    ("rider", LineStyle::LineFlag),
    ("clion", LineStyle::LineFlag),
    ("rubymine", LineStyle::LineFlag),
    ("vim", LineStyle::PathOnly),
    ("nvim", LineStyle::PathOnly),
];

fn line_style_of(binary: &str) -> LineStyle {
    EDITOR_LINE_STYLES
        .iter()
        .find(|(known, _)| *known == binary)
        .map(|(_, style)| *style)
        .unwrap_or(LineStyle::PathOnly)
}

fn with_position(file_path: &str, line: Option<u32>, column: Option<u32>) -> String {
    match (line, column) {
        (Some(line), Some(column)) => format!("{file_path}:{line}:{column}"),
        (Some(line), None) => format!("{file_path}:{line}"),
        _ => file_path.to_string(),
    }
}

fn file_args(
    binary: &str,
    workspace_path: &str,
    file_path: &str,
    line: Option<u32>,
    column: Option<u32>,
) -> Vec<String> {
    match line_style_of(binary) {
        LineStyle::GotoFlag => vec![
            workspace_path.to_string(),
            "-g".to_string(),
            with_position(file_path, line, column),
        ],
        LineStyle::ColonSuffix => vec![with_position(file_path, line, column)],
        LineStyle::LineFlag => {
            let mut args = Vec::new();
            if let Some(line) = line {
                args.push("--line".to_string());
                args.push(line.to_string());
                if let Some(column) = column {
                    args.push("--column".to_string());
                    args.push(column.to_string());
                }
            }
            args.push(file_path.to_string());
            args
        }
        LineStyle::PathOnly => vec!["--".to_string(), file_path.to_string()],
    }
}

#[tauri::command]
pub async fn open_file_in_workspace(
    workspace_path: String,
    file_path: String,
    editor: Option<String>,
    line: Option<u32>,
    column: Option<u32>,
) -> Result<(), EditorError> {
    tauri::async_runtime::spawn_blocking(move || {
        open_file_in_workspace_blocking(workspace_path, file_path, editor, line, column)
    })
    .await
    .map_err(|e| EditorError::Io(std::io::Error::other(e.to_string())))?
}

fn confined_file(workspace_path: &str, file_path: &str) -> Result<(String, String), EditorError> {
    if crate::util::native_path::is_off_disk(Path::new(workspace_path), Path::new(file_path)) {
        return Err(EditorError::OutsideWorkspace(file_path.to_string()));
    }
    let workspace = std::fs::canonicalize(workspace_path)?;
    let file = std::fs::canonicalize(workspace.join(file_path))?;
    if !file.starts_with(&workspace) {
        return Err(EditorError::OutsideWorkspace(file_path.to_string()));
    }
    Ok((
        workspace.to_string_lossy().into_owned(),
        file.to_string_lossy().into_owned(),
    ))
}

pub(crate) fn open_file_in_workspace_blocking(
    workspace_path: String,
    file_path: String,
    editor: Option<String>,
    line: Option<u32>,
    column: Option<u32>,
) -> Result<(), EditorError> {
    let binary = resolve_editor(editor)?.to_string();
    let (workspace_path, file_path) = confined_file(&workspace_path, &file_path)?;

    let mut cmd = crate::path_env::command(&binary);
    cmd.args(file_args(
        &binary,
        &workspace_path,
        &file_path,
        line,
        column,
    ));

    match cmd.spawn() {
        Ok(child) => {
            crate::proc::detach::detach(child);
            Ok(())
        }
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => {
            Err(EditorError::NotFound(binary))
        }
        Err(source) => Err(EditorError::Spawn { binary, source }),
    }
}

const MAX_URL_LEN: usize = 4096;
const URL_FORBIDDEN: &[char] = &['"', '<', '>', '`', '|', '\\', '^', '{', '}'];

fn is_openable_url(url: &str) -> bool {
    if url.is_empty() || url.len() > MAX_URL_LEN {
        return false;
    }
    let lower = url.to_ascii_lowercase();
    if !lower.starts_with("http://") && !lower.starts_with("https://") {
        return false;
    }
    !url.chars()
        .any(|c| c.is_whitespace() || c.is_control() || URL_FORBIDDEN.contains(&c))
}

pub const SETTING_BROWSER_APP: &str = "browser.app";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Platform {
    Mac,
    Linux,
    Windows,
}

impl Platform {
    const fn current() -> Self {
        if cfg!(target_os = "macos") {
            return Platform::Mac;
        }
        if cfg!(target_os = "windows") {
            return Platform::Windows;
        }
        Platform::Linux
    }
}

struct KnownBrowser {
    id: &'static str,
    label: &'static str,
    mac_app: &'static str,
    linux_binary: &'static str,
    windows_exe: &'static str,
}

const KNOWN_BROWSERS: &[KnownBrowser] = &[
    KnownBrowser {
        id: "safari",
        label: "Safari",
        mac_app: "Safari",
        linux_binary: "",
        windows_exe: "",
    },
    KnownBrowser {
        id: "chrome",
        label: "Chrome",
        mac_app: "Google Chrome",
        linux_binary: "google-chrome",
        windows_exe: "Google\\Chrome\\Application\\chrome.exe",
    },
    KnownBrowser {
        id: "arc",
        label: "Arc",
        mac_app: "Arc",
        linux_binary: "",
        windows_exe: "",
    },
    KnownBrowser {
        id: "firefox",
        label: "Firefox",
        mac_app: "Firefox",
        linux_binary: "firefox",
        windows_exe: "Mozilla Firefox\\firefox.exe",
    },
    KnownBrowser {
        id: "edge",
        label: "Edge",
        mac_app: "Microsoft Edge",
        linux_binary: "microsoft-edge",
        windows_exe: "Microsoft\\Edge\\Application\\msedge.exe",
    },
    KnownBrowser {
        id: "brave",
        label: "Brave",
        mac_app: "Brave Browser",
        linux_binary: "brave-browser",
        windows_exe: "BraveSoftware\\Brave-Browser\\Application\\brave.exe",
    },
];

#[derive(Debug, Clone, serde::Serialize)]
pub struct DetectedBrowser {
    pub id: String,
    pub label: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BrowserLaunch {
    pub program: String,
    pub args: Vec<String>,
}

const MAC_APP_DIRS: &[&str] = &[
    "/Applications",
    "/System/Applications",
    "/System/Cryptexes/App/System/Applications",
];

fn locate_browser(platform: Platform, browser: &KnownBrowser) -> Option<PathBuf> {
    match platform {
        Platform::Mac => {
            let bundle = format!("{}.app", browser.mac_app);
            let home_apps =
                std::env::var_os("HOME").map(|home| PathBuf::from(home).join("Applications"));
            MAC_APP_DIRS
                .iter()
                .map(PathBuf::from)
                .chain(home_apps)
                .map(|dir| dir.join(&bundle))
                .find(|candidate| candidate.exists())
        }
        Platform::Linux => {
            if browser.linux_binary.is_empty() {
                return None;
            }
            crate::path_env::which(browser.linux_binary)
                .map(|_| PathBuf::from(browser.linux_binary))
        }
        Platform::Windows => {
            if browser.windows_exe.is_empty() {
                return None;
            }
            ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"]
                .iter()
                .filter_map(std::env::var_os)
                .map(|root| PathBuf::from(root).join(browser.windows_exe))
                .find(|candidate| candidate.exists())
        }
    }
}

fn launch_for(
    platform: Platform,
    browser: &KnownBrowser,
    located: &Path,
    target: &str,
) -> BrowserLaunch {
    match platform {
        Platform::Mac => BrowserLaunch {
            program: "open".to_string(),
            args: vec![
                "-a".to_string(),
                browser.mac_app.to_string(),
                target.to_string(),
            ],
        },
        Platform::Linux | Platform::Windows => BrowserLaunch {
            program: located.to_string_lossy().to_string(),
            args: vec![target.to_string()],
        },
    }
}

fn chosen_launch(
    platform: Platform,
    setting: Option<&str>,
    locate: impl Fn(&KnownBrowser) -> Option<PathBuf>,
    target: &str,
) -> Option<BrowserLaunch> {
    let id = setting?.trim();
    let browser = KNOWN_BROWSERS.iter().find(|known| known.id == id)?;
    let located = locate(browser)?;
    Some(launch_for(platform, browser, &located, target))
}

fn setting_value(conn: &rusqlite::Connection, key: &str) -> Option<String> {
    conn.query_row("SELECT value FROM settings WHERE key = ?1", [key], |row| {
        row.get::<_, String>(0)
    })
    .ok()
}

pub(crate) fn read_text_setting(app: &tauri::AppHandle, key: &str) -> Option<String> {
    use tauri::Manager;
    let database = app.try_state::<crate::db::Db>()?;
    let conn = database.0.lock().ok()?;
    setting_value(&conn, key)
}

pub fn chosen_browser_launch(app: &tauri::AppHandle, target: &str) -> Option<BrowserLaunch> {
    let setting = read_text_setting(app, SETTING_BROWSER_APP);
    let platform = Platform::current();
    chosen_launch(
        platform,
        setting.as_deref(),
        |browser| locate_browser(platform, browser),
        target,
    )
}

pub fn run_browser_launch(launch: &BrowserLaunch) -> bool {
    let mut command = Command::new(&launch.program);
    command.args(&launch.args);
    if cfg!(target_os = "macos") {
        return command.status().map(|s| s.success()).unwrap_or(false);
    }
    match command.spawn() {
        Ok(child) => {
            crate::proc::detach::detach(child);
            true
        }
        Err(_) => false,
    }
}

fn detected_browsers(platform: Platform) -> Vec<DetectedBrowser> {
    KNOWN_BROWSERS
        .iter()
        .filter(|browser| locate_browser(platform, browser).is_some())
        .map(|browser| DetectedBrowser {
            id: browser.id.to_string(),
            label: browser.label.to_string(),
        })
        .collect()
}

#[tauri::command(async)]
pub fn detect_browsers() -> Vec<DetectedBrowser> {
    detected_browsers(Platform::current())
}

#[tauri::command]
pub async fn open_url(app: tauri::AppHandle, url: String) -> Result<(), MessageError> {
    tauri::async_runtime::spawn_blocking(move || open_url_blocking(&app, url))
        .await
        .map_err(|e| MessageError::Failed(e.to_string()))?
}

fn open_url_blocking(app: &tauri::AppHandle, url: String) -> Result<(), MessageError> {
    if !is_openable_url(&url) {
        return Err(MessageError::Refused(
            "refused to open a url that is not a plain http(s) address".to_string(),
        ));
    }

    if let Some(launch) = chosen_browser_launch(app, &url) {
        if run_browser_launch(&launch) {
            return Ok(());
        }
    }

    open_with_system(&url)
}

fn open_with_system(target: &str) -> Result<(), MessageError> {
    crate::proc::open::open_target(target).map_err(|e| MessageError::Failed(e.to_string()))
}

const FOLDER_PRIVACY_PANE: &str =
    "x-apple.systempreferences:com.apple.preference.security?Privacy_FilesAndFolders";

const CALENDAR_PRIVACY_PANE: &str =
    "x-apple.systempreferences:com.apple.preference.security?Privacy_Calendars";

const CONTACTS_PRIVACY_PANE: &str =
    "x-apple.systempreferences:com.apple.preference.security?Privacy_Contacts";

const MICROPHONE_PRIVACY_PANE: &str =
    "x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone";

const SCREEN_RECORDING_PRIVACY_PANE: &str =
    "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture";

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum PrivacyPane {
    FilesAndFolders,
    Calendars,
    Contacts,
    Microphone,
    ScreenRecording,
}

#[tauri::command]
pub async fn open_privacy_settings(pane: Option<PrivacyPane>) -> Result<(), MessageError> {
    let pane = pane.unwrap_or(PrivacyPane::FilesAndFolders);
    tauri::async_runtime::spawn_blocking(move || open_privacy_settings_blocking(pane))
        .await
        .map_err(|e| MessageError::Failed(e.to_string()))?
}

fn open_privacy_settings_blocking(pane: PrivacyPane) -> Result<(), MessageError> {
    privacy_pane(pane).and_then(open_with_system)
}

fn privacy_pane(pane: PrivacyPane) -> Result<&'static str, MessageError> {
    if !cfg!(target_os = "macos") {
        return Err(MessageError::Refused(
            "privacy settings exist on macOS only".to_string(),
        ));
    }
    match pane {
        PrivacyPane::FilesAndFolders => Ok(FOLDER_PRIVACY_PANE),
        PrivacyPane::Calendars => Ok(CALENDAR_PRIVACY_PANE),
        PrivacyPane::Contacts => Ok(CONTACTS_PRIVACY_PANE),
        PrivacyPane::Microphone => Ok(MICROPHONE_PRIVACY_PANE),
        PrivacyPane::ScreenRecording => Ok(SCREEN_RECORDING_PRIVACY_PANE),
    }
}

#[cfg(test)]
mod tests {
    use super::{
        chosen_launch, confined_file, file_args, is_openable_url, privacy_pane, resolve_editor,
        setting_value, BrowserLaunch, EditorError, KnownBrowser, Platform, PrivacyPane,
        CALENDAR_PRIVACY_PANE, CONTACTS_PRIVACY_PANE, FOLDER_PRIVACY_PANE, KNOWN_BROWSERS,
        MAX_URL_LEN, MICROPHONE_PRIVACY_PANE, SCREEN_RECORDING_PRIVACY_PANE, SETTING_BROWSER_APP,
    };
    use std::path::PathBuf;

    #[test]
    fn an_editor_outside_the_table_is_refused() {
        assert!(resolve_editor(Some("/tmp/payload".to_string())).is_err());
        assert!(resolve_editor(Some("sh".to_string())).is_err());
        assert!(resolve_editor(Some("code --evil".to_string())).is_err());
    }

    #[test]
    fn a_listed_editor_and_the_default_resolve() {
        assert_eq!(resolve_editor(Some("zed".to_string())).unwrap(), "zed");
        assert_eq!(resolve_editor(None).unwrap(), "code");
    }

    const URL: &str = "https://harborline.test/pay?id=1&x=2";

    fn installed(ids: &'static [&'static str]) -> impl Fn(&KnownBrowser) -> Option<PathBuf> {
        move |browser| {
            ids.contains(&browser.id)
                .then(|| PathBuf::from(format!("/found/{}", browser.id)))
        }
    }

    #[test]
    fn accepts_a_real_oauth_url_with_query_parameters() {
        assert!(is_openable_url(
            "https://claude.ai/oauth/authorize?code=1&client_id=abc&redirect_uri=http%3A%2F%2Flocalhost"
        ));
    }

    #[test]
    fn rejects_characters_no_url_may_carry() {
        assert!(!is_openable_url("https://x.test/a\u{60}whoami\u{60}"));
        assert!(!is_openable_url("https://x.test/a|calc.exe"));
        assert!(!is_openable_url("https://x.test/a\"b"));
        assert!(!is_openable_url("https://x.test/a b"));
        assert!(!is_openable_url("https://x.test/a\nb"));
        assert!(!is_openable_url(&format!(
            "https://x.test/{}",
            "a".repeat(MAX_URL_LEN)
        )));
    }

    #[test]
    fn rejects_every_scheme_but_http_and_https() {
        assert!(!is_openable_url("file:///etc/passwd"));
        assert!(!is_openable_url("javascript:alert(1)"));
        assert!(!is_openable_url("ftp://x.test/a"));
        assert!(!is_openable_url(""));
    }

    #[test]
    fn macos_opens_the_chosen_app_with_the_url_as_its_own_argument() {
        let launch = chosen_launch(Platform::Mac, Some("chrome"), installed(&["chrome"]), URL);
        assert_eq!(
            launch,
            Some(BrowserLaunch {
                program: "open".to_string(),
                args: vec![
                    "-a".to_string(),
                    "Google Chrome".to_string(),
                    URL.to_string()
                ],
            })
        );
    }

    #[test]
    fn linux_and_windows_run_the_located_binary_with_only_the_url() {
        let linux = chosen_launch(
            Platform::Linux,
            Some("firefox"),
            installed(&["firefox"]),
            URL,
        );
        assert_eq!(
            linux,
            Some(BrowserLaunch {
                program: "/found/firefox".to_string(),
                args: vec![URL.to_string()],
            })
        );
        let windows = chosen_launch(Platform::Windows, Some("edge"), installed(&["edge"]), URL);
        assert_eq!(
            windows,
            Some(BrowserLaunch {
                program: "/found/edge".to_string(),
                args: vec![URL.to_string()],
            })
        );
    }

    #[test]
    fn a_missing_browser_falls_back_to_the_system_one() {
        assert_eq!(
            chosen_launch(Platform::Mac, Some("arc"), installed(&["chrome"]), URL),
            None
        );
    }

    #[test]
    fn no_choice_or_the_system_choice_uses_the_system_browser() {
        assert_eq!(
            chosen_launch(Platform::Mac, None, installed(&["chrome"]), URL),
            None
        );
        assert_eq!(
            chosen_launch(Platform::Mac, Some("system"), installed(&["chrome"]), URL),
            None
        );
        assert_eq!(
            chosen_launch(Platform::Mac, Some(""), installed(&["chrome"]), URL),
            None
        );
    }

    #[test]
    fn an_unknown_id_never_becomes_a_program_name() {
        let everything = |_: &KnownBrowser| Some(PathBuf::from("/found/any"));
        assert_eq!(
            chosen_launch(Platform::Linux, Some("rm -rf /"), everything, URL),
            None
        );
        assert_eq!(
            chosen_launch(Platform::Linux, Some("/usr/bin/evil"), everything, URL),
            None
        );
    }

    #[test]
    fn known_browser_ids_are_unique_and_never_claim_the_system_id() {
        let mut ids: Vec<&str> = KNOWN_BROWSERS.iter().map(|b| b.id).collect();
        ids.sort_unstable();
        ids.dedup();
        assert_eq!(ids.len(), KNOWN_BROWSERS.len());
        assert!(!ids.contains(&"system"));
        assert!(KNOWN_BROWSERS.iter().all(|b| !b.mac_app.is_empty()));
    }

    #[test]
    fn the_saved_browser_choice_is_read_from_the_settings_table() {
        let conn = rusqlite::Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL);",
        )
        .unwrap();
        assert_eq!(setting_value(&conn, SETTING_BROWSER_APP), None);
        conn.execute(
            "INSERT INTO settings (key, value, updated_at) VALUES (?1, 'arc', 1)",
            [SETTING_BROWSER_APP],
        )
        .unwrap();
        let saved = setting_value(&conn, SETTING_BROWSER_APP);
        assert_eq!(saved.as_deref(), Some("arc"));
        let launch = chosen_launch(Platform::Mac, saved.as_deref(), installed(&["arc"]), URL);
        assert_eq!(launch.map(|l| l.args[1].clone()).as_deref(), Some("Arc"));
    }

    #[test]
    fn the_privacy_door_opens_the_files_and_folders_pane_on_macos_only() {
        assert!(FOLDER_PRIVACY_PANE.starts_with("x-apple.systempreferences:"));
        assert!(FOLDER_PRIVACY_PANE.ends_with("Privacy_FilesAndFolders"));
        assert!(!is_openable_url(FOLDER_PRIVACY_PANE));
        assert_eq!(
            privacy_pane(PrivacyPane::FilesAndFolders).is_ok(),
            cfg!(target_os = "macos")
        );
    }

    #[test]
    fn the_calendar_privacy_door_opens_the_calendars_pane_on_macos_only() {
        assert!(CALENDAR_PRIVACY_PANE.starts_with("x-apple.systempreferences:"));
        assert!(CALENDAR_PRIVACY_PANE.ends_with("Privacy_Calendars"));
        assert!(!is_openable_url(CALENDAR_PRIVACY_PANE));
        let opened = privacy_pane(PrivacyPane::Calendars);
        assert_eq!(opened.is_ok(), cfg!(target_os = "macos"));
        if cfg!(target_os = "macos") {
            assert_eq!(opened.ok(), Some(CALENDAR_PRIVACY_PANE));
        }
    }

    #[test]
    fn the_contacts_privacy_door_opens_the_contacts_pane_on_macos_only() {
        assert!(CONTACTS_PRIVACY_PANE.ends_with("Privacy_Contacts"));
        let pane: PrivacyPane = serde_json::from_str(r#""contacts""#).unwrap();
        assert_eq!(pane, PrivacyPane::Contacts);
        assert_eq!(privacy_pane(pane).is_ok(), cfg!(target_os = "macos"));
    }

    #[test]
    fn the_recording_privacy_doors_open_the_microphone_and_screen_recording_panes() {
        assert!(MICROPHONE_PRIVACY_PANE.ends_with("Privacy_Microphone"));
        assert!(SCREEN_RECORDING_PRIVACY_PANE.ends_with("Privacy_ScreenCapture"));
        assert!(!is_openable_url(MICROPHONE_PRIVACY_PANE));
        assert!(!is_openable_url(SCREEN_RECORDING_PRIVACY_PANE));
        let microphone: PrivacyPane = serde_json::from_str(r#""microphone""#).unwrap();
        let screen: PrivacyPane = serde_json::from_str(r#""screenRecording""#).unwrap();
        assert_eq!(microphone, PrivacyPane::Microphone);
        assert_eq!(screen, PrivacyPane::ScreenRecording);
        if cfg!(target_os = "macos") {
            assert_eq!(privacy_pane(microphone).ok(), Some(MICROPHONE_PRIVACY_PANE));
            assert_eq!(
                privacy_pane(screen).ok(),
                Some(SCREEN_RECORDING_PRIVACY_PANE)
            );
        }
    }

    #[test]
    fn a_privacy_pane_is_read_from_its_camel_case_name() {
        let pane: PrivacyPane = serde_json::from_str(r#""calendars""#).unwrap();
        assert_eq!(pane, PrivacyPane::Calendars);
        assert!(serde_json::from_str::<PrivacyPane>(r#""addressBook""#).is_err());
    }

    const FILE: &str = "/work/ledger-core/src/billing/rounding.ts";
    const ROOT: &str = "/work/ledger-core";

    #[test]
    fn a_goto_editor_takes_the_line_and_column_after_the_file() {
        for binary in ["code", "cursor"] {
            assert_eq!(
                file_args(binary, ROOT, FILE, Some(42), Some(13)),
                vec![
                    ROOT,
                    "-g",
                    "/work/ledger-core/src/billing/rounding.ts:42:13"
                ]
            );
            assert_eq!(
                file_args(binary, ROOT, FILE, Some(42), None),
                vec![ROOT, "-g", "/work/ledger-core/src/billing/rounding.ts:42"]
            );
            assert_eq!(
                file_args(binary, ROOT, FILE, None, None),
                vec![ROOT, "-g", FILE]
            );
        }
    }

    #[test]
    fn a_colon_editor_takes_the_position_as_a_suffix() {
        for binary in ["zed", "subl"] {
            assert_eq!(
                file_args(binary, ROOT, FILE, Some(7), Some(2)),
                vec!["/work/ledger-core/src/billing/rounding.ts:7:2"]
            );
            assert_eq!(file_args(binary, ROOT, FILE, None, Some(2)), vec![FILE]);
        }
    }

    #[test]
    fn a_jetbrains_editor_takes_line_and_column_flags() {
        for binary in [
            "webstorm",
            "idea",
            "pycharm",
            "goland",
            "rustrover",
            "phpstorm",
            "rider",
            "clion",
            "rubymine",
        ] {
            assert_eq!(
                file_args(binary, ROOT, FILE, Some(42), Some(13)),
                vec!["--line", "42", "--column", "13", FILE]
            );
            assert_eq!(
                file_args(binary, ROOT, FILE, Some(42), None),
                vec!["--line", "42", FILE]
            );
            assert_eq!(file_args(binary, ROOT, FILE, None, None), vec![FILE]);
        }
    }

    #[test]
    fn a_terminal_editor_keeps_the_plain_path() {
        for binary in ["vim", "nvim"] {
            assert_eq!(
                file_args(binary, ROOT, FILE, Some(42), Some(13)),
                vec!["--", FILE]
            );
        }
    }

    fn workspace_fixture(label: &str) -> PathBuf {
        let root = std::env::temp_dir().join(format!(
            "goodboy-editor-{label}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(root.join("ledger-core/src")).unwrap();
        std::fs::write(root.join("ledger-core/src/rounding.ts"), "x").unwrap();
        std::fs::write(root.join("outside.ts"), "x").unwrap();
        root
    }

    #[test]
    fn a_file_inside_the_workspace_resolves_to_an_absolute_path() {
        let root = workspace_fixture("inside");
        let workspace = root.join("ledger-core");
        let (resolved_workspace, resolved_file) =
            confined_file(workspace.to_str().unwrap(), "src/rounding.ts").unwrap();
        assert!(resolved_file.starts_with(&resolved_workspace));
        assert!(resolved_file.ends_with("src/rounding.ts"));
        let _ = std::fs::remove_dir_all(root);
    }

    #[cfg(windows)]
    #[test]
    fn a_file_on_another_computer_is_refused_before_it_is_looked_up() {
        let root = workspace_fixture("elsewhere");
        let workspace = root.join("ledger-core");
        for path in [
            r"\\harborline.invalid\share\rounding.ts",
            "//harborline.invalid/share/rounding.ts",
        ] {
            assert!(matches!(
                confined_file(workspace.to_str().unwrap(), path),
                Err(EditorError::OutsideWorkspace(_))
            ));
        }
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn a_file_outside_the_workspace_or_option_shaped_is_refused() {
        let root = workspace_fixture("outside");
        let workspace = root.join("ledger-core");
        let workspace_text = workspace.to_str().unwrap();
        let sibling = root.join("outside.ts");
        for escaping in [sibling.to_str().unwrap(), "../outside.ts"] {
            assert!(matches!(
                confined_file(workspace_text, escaping),
                Err(EditorError::OutsideWorkspace(_))
            ));
        }
        assert!(confined_file(workspace_text, "--help").is_err());
        let _ = std::fs::remove_dir_all(root);
    }
}
