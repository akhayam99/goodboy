use std::cmp::Ordering;
use std::fs::{self, File, Metadata};
use std::io::Read;
use std::path::{Component, Path, PathBuf};
use std::time::UNIX_EPOCH;

use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;
use serde::Serialize;
use thiserror::Error;

use crate::util::native_path::relative_text;
use crate::util::open_guard::{refuse_executable, ExecutableRefused};
use crate::util::scoped_path::{resolve_within, ScopedPathError};

const TEXT_MAX_BYTES: usize = 256 * 1024;
const SNIFF_BYTES: usize = 8192;

#[derive(Debug, Error)]
pub enum ExploreError {
    #[error("path escapes the session directory")]
    OutsideSession,
    #[error("path is not a directory")]
    NotDirectory,
    #[error("path is not a file")]
    NotFile,
    #[error("file exceeds {0} byte limit")]
    TooLarge(usize),
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error(transparent)]
    Executable(#[from] ExecutableRefused),
    #[error(transparent)]
    Editor(#[from] crate::editor::EditorError),
}

crate::util::impl_error_serialize!(ExploreError);

impl From<crate::proc::open::OpenError> for ExploreError {
    fn from(error: crate::proc::open::OpenError) -> Self {
        match error {
            crate::proc::open::OpenError::Refused(refused) => ExploreError::Executable(refused),
            crate::proc::open::OpenError::Io(io) => ExploreError::Io(io),
        }
    }
}

impl ExploreError {
    fn kind(&self) -> &'static str {
        match self {
            ExploreError::OutsideSession => "outside_session",
            ExploreError::NotDirectory => "not_directory",
            ExploreError::NotFile => "not_file",
            ExploreError::TooLarge(_) => "too_large",
            ExploreError::Io(_) => "io",
            ExploreError::Executable(_) => "executable_refused",
            ExploreError::Editor(error) => error.kind(),
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExploreEntry {
    name: String,
    rel_path: String,
    is_dir: bool,
    size_bytes: u64,
    modified_at: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum ExploreContent {
    Text { text: String, truncated: bool },
    DataUrl { url: String },
    Binary { size: u64 },
}

fn resolve_path(session_dir: &str, rel_path: &str) -> Result<PathBuf, ExploreError> {
    let relative = Path::new(rel_path);
    if relative.is_absolute()
        || relative
            .components()
            .any(|component| !matches!(component, Component::Normal(_)))
    {
        return Err(ExploreError::OutsideSession);
    }
    Ok(resolve_within(Path::new(session_dir), relative)?)
}

impl From<ScopedPathError> for ExploreError {
    fn from(error: ScopedPathError) -> Self {
        match error {
            ScopedPathError::Escapes => ExploreError::OutsideSession,
            ScopedPathError::Unavailable => {
                ExploreError::Io(std::io::Error::from(std::io::ErrorKind::NotFound))
            }
            ScopedPathError::Unsupported => {
                ExploreError::Io(std::io::Error::from(std::io::ErrorKind::Unsupported))
            }
        }
    }
}

fn modified_at(metadata: &Metadata) -> Option<String> {
    let seconds = metadata
        .modified()
        .ok()?
        .duration_since(UNIX_EPOCH)
        .ok()?
        .as_secs() as i64;
    let (year, month, day, hour, minute, second) = crate::util::epoch_secs_to_datetime(seconds);
    Some(format!(
        "{year:04}-{month:02}-{day:02}T{hour:02}:{minute:02}:{second:02}Z"
    ))
}

fn entry_order(left: &ExploreEntry, right: &ExploreEntry) -> Ordering {
    right
        .is_dir
        .cmp(&left.is_dir)
        .then_with(|| left.name.to_lowercase().cmp(&right.name.to_lowercase()))
        .then_with(|| left.name.cmp(&right.name))
}

fn is_dataurl_path(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|value| value.to_str())
            .map(str::to_ascii_lowercase)
            .as_deref(),
        Some("bmp" | "gif" | "ico" | "jpeg" | "jpg" | "pdf" | "png" | "webp")
    )
}

fn looks_like_text(path: &Path) -> Result<bool, ExploreError> {
    let mut head = Vec::with_capacity(SNIFF_BYTES);
    File::open(path)?
        .take(SNIFF_BYTES as u64)
        .read_to_end(&mut head)?;
    if head.contains(&0) {
        return Ok(false);
    }
    match std::str::from_utf8(&head) {
        Ok(_) => Ok(true),
        Err(error) => Ok(error.error_len().is_none() && head.len() == SNIFF_BYTES),
    }
}

fn mime_for(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|value| value.to_str())
        .map(str::to_ascii_lowercase)
        .as_deref()
    {
        Some("bmp") => "image/bmp",
        Some("gif") => "image/gif",
        Some("ico") => "image/x-icon",
        Some("jpeg") | Some("jpg") => "image/jpeg",
        Some("pdf") => "application/pdf",
        Some("png") => "image/png",
        Some("webp") => "image/webp",
        _ => "application/octet-stream",
    }
}

fn read_text(path: &Path) -> Result<ExploreContent, ExploreError> {
    let mut bytes = Vec::with_capacity(TEXT_MAX_BYTES + 1);
    File::open(path)?
        .take((TEXT_MAX_BYTES + 1) as u64)
        .read_to_end(&mut bytes)?;
    let truncated = bytes.len() > TEXT_MAX_BYTES;
    bytes.truncate(TEXT_MAX_BYTES);
    Ok(ExploreContent::Text {
        text: String::from_utf8_lossy(&bytes).into_owned(),
        truncated,
    })
}

fn read_binary(path: &Path, metadata: &Metadata) -> Result<ExploreContent, ExploreError> {
    if metadata.len() > crate::attachment::MAX_BYTES as u64 {
        return Err(ExploreError::TooLarge(crate::attachment::MAX_BYTES));
    }
    let bytes = fs::read(path)?;
    if bytes.len() > crate::attachment::MAX_BYTES {
        return Err(ExploreError::TooLarge(crate::attachment::MAX_BYTES));
    }
    Ok(ExploreContent::DataUrl {
        url: format!("data:{};base64,{}", mime_for(path), STANDARD.encode(bytes)),
    })
}

#[tauri::command]
pub async fn explore_list(
    session_dir: String,
    rel_path: String,
) -> Result<Vec<ExploreEntry>, ExploreError> {
    tauri::async_runtime::spawn_blocking(move || explore_list_blocking(session_dir, rel_path))
        .await
        .map_err(|error| ExploreError::Io(std::io::Error::other(error.to_string())))?
}

fn explore_list_blocking(
    session_dir: String,
    rel_path: String,
) -> Result<Vec<ExploreEntry>, ExploreError> {
    let path = resolve_path(&session_dir, &rel_path)?;
    if !path.is_dir() {
        return Err(ExploreError::NotDirectory);
    }
    let mut entries = fs::read_dir(path)?
        .filter_map(|result| result.ok())
        .filter_map(|entry| {
            let name = entry.file_name().to_string_lossy().into_owned();
            if name.starts_with('.') {
                return None;
            }
            let metadata = fs::metadata(entry.path())
                .or_else(|_| entry.metadata())
                .ok()?;
            let rel_path = relative_text(&Path::new(&rel_path).join(&name));
            Some(ExploreEntry {
                name,
                rel_path,
                is_dir: metadata.is_dir(),
                size_bytes: metadata.len(),
                modified_at: modified_at(&metadata),
            })
        })
        .collect::<Vec<_>>();
    entries.sort_by(entry_order);
    Ok(entries)
}

#[tauri::command]
pub async fn explore_read(
    session_dir: String,
    rel_path: String,
) -> Result<ExploreContent, ExploreError> {
    tauri::async_runtime::spawn_blocking(move || explore_read_blocking(session_dir, rel_path))
        .await
        .map_err(|error| ExploreError::Io(std::io::Error::other(error.to_string())))?
}

fn explore_read_blocking(
    session_dir: String,
    rel_path: String,
) -> Result<ExploreContent, ExploreError> {
    let path = resolve_path(&session_dir, &rel_path)?;
    let metadata = fs::metadata(&path)?;
    if !metadata.is_file() {
        return Err(ExploreError::NotFile);
    }
    if is_dataurl_path(&path) {
        return read_binary(&path, &metadata);
    }
    if looks_like_text(&path)? {
        return read_text(&path);
    }
    Ok(ExploreContent::Binary {
        size: metadata.len(),
    })
}

#[tauri::command]
pub async fn explore_open(
    session_dir: String,
    rel_path: String,
    reveal: bool,
    editor: Option<String>,
    line: Option<u32>,
    column: Option<u32>,
) -> Result<(), ExploreError> {
    tauri::async_runtime::spawn_blocking(move || {
        explore_open_blocking(session_dir, rel_path, reveal, editor, line, column)
    })
    .await
    .map_err(|error| ExploreError::Io(std::io::Error::other(error.to_string())))?
}

fn open_folder(path: &Path, reveal: bool, editor: Option<String>) -> Result<(), ExploreError> {
    if reveal {
        return spawn_and_reap(path, true);
    }
    let Some(binary) = editor else {
        return Err(ExploreError::NotFile);
    };
    crate::editor::open_in_editor_blocking(path.to_string_lossy().to_string(), Some(binary))?;
    Ok(())
}

fn is_shown_in_its_folder(path: &Path, is_asked: bool, is_windows: bool) -> bool {
    is_asked || (is_windows && refuse_executable(path).is_err())
}

fn spawn_and_reap(path: &Path, reveal: bool) -> Result<(), ExploreError> {
    if is_shown_in_its_folder(path, reveal, cfg!(windows)) {
        crate::proc::open::reveal(path)?;
        return Ok(());
    }
    crate::proc::open::open_path(path)?;
    Ok(())
}

fn explore_open_blocking(
    session_dir: String,
    rel_path: String,
    reveal: bool,
    editor: Option<String>,
    line: Option<u32>,
    column: Option<u32>,
) -> Result<(), ExploreError> {
    let path = resolve_path(&session_dir, &rel_path)?;
    if path.is_dir() {
        return open_folder(&path, reveal, editor);
    }
    if !path.is_file() {
        return Err(ExploreError::NotFile);
    }
    if let Some(binary) = editor.filter(|_| !reveal) {
        crate::editor::open_file_in_workspace_blocking(
            session_dir,
            path.to_string_lossy().into_owned(),
            Some(binary),
            line,
            column,
        )?;
        return Ok(());
    }
    spawn_and_reap(&path, reveal)
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::Path;

    #[cfg(unix)]
    use super::explore_open_blocking;
    use super::{
        explore_list_blocking, explore_read_blocking, is_shown_in_its_folder, ExploreContent,
        ExploreError, SNIFF_BYTES, TEXT_MAX_BYTES,
    };

    #[test]
    fn windows_shows_a_program_in_its_folder_where_others_refuse_it() {
        let program = Path::new("/work/ledger-core/setup.exe");
        let document = Path::new("/work/ledger-core/Report.pdf");
        assert!(is_shown_in_its_folder(program, false, true));
        assert!(!is_shown_in_its_folder(program, false, false));
        assert!(!is_shown_in_its_folder(document, false, true));
        assert!(is_shown_in_its_folder(document, true, false));
    }

    #[cfg(unix)]
    #[test]
    fn open_refuses_executable_files() {
        let root = test_root("exec-open");
        fs::create_dir_all(&root).unwrap();
        for name in ["Report.command", "Run.SH", "Northwind.app", "setup.exe"] {
            fs::write(root.join(name), "echo acme").unwrap();
            let opened = explore_open_blocking(
                root.to_string_lossy().into_owned(),
                name.to_string(),
                false,
                None,
                None,
                None,
            );
            assert!(matches!(opened, Err(ExploreError::Executable(_))), "{name}");
        }
        fs::remove_dir_all(root).unwrap();
    }

    fn test_root(name: &str) -> std::path::PathBuf {
        std::env::temp_dir().join(format!(
            "goodboy-explore-{name}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ))
    }

    #[test]
    fn lists_directories_first_and_skips_dotfiles() {
        let root = test_root("list");
        fs::create_dir_all(root.join("Beta")).unwrap();
        fs::write(root.join("zeta.txt"), "zeta").unwrap();
        fs::write(root.join("alpha.txt"), "alpha").unwrap();
        fs::write(root.join(".goodboy"), "marker").unwrap();

        let entries =
            explore_list_blocking(root.to_string_lossy().into_owned(), String::new()).unwrap();

        assert_eq!(
            entries
                .iter()
                .map(|entry| entry.name.as_str())
                .collect::<Vec<_>>(),
            vec!["Beta", "alpha.txt", "zeta.txt"]
        );
        assert!(entries[0].is_dir);
        assert!(!entries[1].is_dir);
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn rejects_parent_and_absolute_paths() {
        let root = test_root("invalid-paths");
        fs::create_dir_all(&root).unwrap();

        let parent = explore_list_blocking(root.to_string_lossy().into_owned(), "..".to_string());
        let absolute = explore_list_blocking(
            root.to_string_lossy().into_owned(),
            root.to_string_lossy().into_owned(),
        );

        assert!(matches!(parent, Err(ExploreError::OutsideSession)));
        assert!(matches!(absolute, Err(ExploreError::OutsideSession)));
        fs::remove_dir_all(root).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn rejects_symlinks_that_point_outside_the_session() {
        let root = test_root("symlink-root");
        let outside = test_root("symlink-outside");
        fs::create_dir_all(&root).unwrap();
        fs::create_dir_all(&outside).unwrap();
        fs::write(outside.join("secret.txt"), "secret").unwrap();
        std::os::unix::fs::symlink(outside.join("secret.txt"), root.join("linked.txt")).unwrap();

        let result = explore_read_blocking(
            root.to_string_lossy().into_owned(),
            "linked.txt".to_string(),
        );

        assert!(matches!(result, Err(ExploreError::OutsideSession)));
        fs::remove_dir_all(root).unwrap();
        fs::remove_dir_all(outside).unwrap();
    }

    #[test]
    fn truncates_text_over_the_limit() {
        let root = test_root("text-limit");
        fs::create_dir_all(&root).unwrap();
        fs::write(root.join("large.txt"), vec![b'a'; TEXT_MAX_BYTES + 1]).unwrap();

        let content =
            explore_read_blocking(root.to_string_lossy().into_owned(), "large.txt".to_string())
                .unwrap();

        match content {
            ExploreContent::Text { text, truncated } => {
                assert_eq!(text.len(), TEXT_MAX_BYTES);
                assert!(truncated);
            }
            ExploreContent::DataUrl { .. } | ExploreContent::Binary { .. } => {
                panic!("expected text content")
            }
        }
        fs::remove_dir_all(root).unwrap();
    }

    fn read_in(root: &std::path::Path, name: &str) -> ExploreContent {
        explore_read_blocking(root.to_string_lossy().into_owned(), name.to_string()).unwrap()
    }

    #[test]
    fn reads_unknown_extensions_and_extensionless_files_as_text() {
        let root = test_root("text-by-content");
        fs::create_dir_all(&root).unwrap();
        fs::write(root.join("mod.mts"), "export const a = 1;").unwrap();
        fs::write(root.join("tsconfig.jsonc"), "{ \"a\": 1 }").unwrap();
        fs::write(root.join("LICENSE"), "MIT").unwrap();

        for name in ["mod.mts", "tsconfig.jsonc", "LICENSE"] {
            assert!(matches!(read_in(&root, name), ExploreContent::Text { .. }));
        }
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn a_nul_byte_in_the_first_8kb_is_binary_without_a_payload() {
        let root = test_root("binary-nul");
        fs::create_dir_all(&root).unwrap();
        let mut bytes = b"header".to_vec();
        bytes.push(0);
        bytes.extend_from_slice(b"tail");
        fs::write(root.join("data.dat"), &bytes).unwrap();

        match read_in(&root, "data.dat") {
            ExploreContent::Binary { size } => assert_eq!(size, bytes.len() as u64),
            _ => panic!("expected binary"),
        }
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn invalid_utf8_is_binary_and_a_zip_is_no_longer_a_data_url() {
        let root = test_root("binary-utf8");
        fs::create_dir_all(&root).unwrap();
        fs::write(root.join("latin.txt"), [0x63, 0x61, 0x66, 0xE9, 0x20, 0x61]).unwrap();
        fs::write(root.join("a.zip"), b"PK\x03\x04\x00\x00").unwrap();

        assert!(matches!(
            read_in(&root, "latin.txt"),
            ExploreContent::Binary { .. }
        ));
        assert!(matches!(
            read_in(&root, "a.zip"),
            ExploreContent::Binary { .. }
        ));
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn a_utf8_sequence_cut_at_the_8kb_edge_is_still_text() {
        let root = test_root("cut-sequence");
        fs::create_dir_all(&root).unwrap();
        let mut text = "a".repeat(SNIFF_BYTES - 1);
        text.push('\u{00e8}');
        text.push_str("tail");
        fs::write(root.join("cut.txt"), &text).unwrap();

        assert!(matches!(
            read_in(&root, "cut.txt"),
            ExploreContent::Text { .. }
        ));
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn a_truncated_sequence_at_the_end_of_a_short_file_is_binary() {
        let root = test_root("short-cut");
        fs::create_dir_all(&root).unwrap();
        fs::write(root.join("short.txt"), [0x61, 0xC3]).unwrap();

        assert!(matches!(
            read_in(&root, "short.txt"),
            ExploreContent::Binary { .. }
        ));
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn image_and_pdf_extensions_stay_data_urls() {
        let root = test_root("data-urls");
        fs::create_dir_all(&root).unwrap();
        fs::write(root.join("a.png"), [0x89, 0x50, 0x4E, 0x47, 0]).unwrap();
        fs::write(root.join("b.pdf"), b"%PDF-1.4").unwrap();

        for name in ["a.png", "b.pdf"] {
            assert!(matches!(
                read_in(&root, name),
                ExploreContent::DataUrl { .. }
            ));
        }
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn rejects_reading_directories_and_listing_files() {
        let root = test_root("wrong-kind");
        fs::create_dir_all(&root).unwrap();
        fs::write(root.join("file.txt"), "text").unwrap();

        let read = explore_read_blocking(root.to_string_lossy().into_owned(), String::new());
        let list =
            explore_list_blocking(root.to_string_lossy().into_owned(), "file.txt".to_string());

        assert!(matches!(read, Err(ExploreError::NotFile)));
        assert!(matches!(list, Err(ExploreError::NotDirectory)));
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn opening_with_an_editor_refuses_a_path_outside_the_session() {
        let root = test_root("editor-outside");
        fs::create_dir_all(&root).unwrap();

        let result = explore_open_blocking(
            root.to_string_lossy().into_owned(),
            "../escape.txt".to_string(),
            false,
            Some("goodboy-test-no-such-editor".to_string()),
            None,
            None,
        );

        assert!(matches!(result, Err(ExploreError::OutsideSession)));
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn opening_with_an_unknown_editor_is_refused() {
        let root = test_root("editor-missing");
        fs::create_dir_all(&root).unwrap();
        fs::write(root.join("page.tsx"), "export {}").unwrap();

        let result = explore_open_blocking(
            root.to_string_lossy().into_owned(),
            "page.tsx".to_string(),
            false,
            Some("goodboy-test-no-such-editor".to_string()),
            None,
            None,
        );

        let error = result.expect_err("an unknown editor must fail");
        let serialized = serde_json::to_value(&error).unwrap();
        assert_eq!(serialized["kind"], "editor_unknown");
        assert!(serialized["message"]
            .as_str()
            .unwrap()
            .contains("goodboy-test-no-such-editor"));
        fs::remove_dir_all(root).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn lists_a_linked_folder_as_a_folder() {
        let root = test_root("linked-folder");
        fs::create_dir_all(root.join("packages/ledger-core")).unwrap();
        std::os::unix::fs::symlink(root.join("packages"), root.join("shared")).unwrap();
        fs::write(root.join("notes.txt"), "notes").unwrap();

        let entries =
            explore_list_blocking(root.to_string_lossy().into_owned(), String::new()).unwrap();

        let shared = entries.iter().find(|entry| entry.name == "shared").unwrap();
        assert!(shared.is_dir);
        let listed =
            explore_list_blocking(root.to_string_lossy().into_owned(), "shared".to_string())
                .unwrap();
        assert_eq!(listed[0].name, "ledger-core");
        fs::remove_dir_all(root).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn keeps_a_broken_link_listed_as_a_file() {
        let root = test_root("broken-link");
        fs::create_dir_all(&root).unwrap();
        std::os::unix::fs::symlink(root.join("gone"), root.join("dangling")).unwrap();

        let entries =
            explore_list_blocking(root.to_string_lossy().into_owned(), String::new()).unwrap();

        assert_eq!(entries.len(), 1);
        assert_eq!(entries[0].name, "dangling");
        assert!(!entries[0].is_dir);
        fs::remove_dir_all(root).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn a_linked_folder_outside_the_session_lists_but_does_not_open() {
        let root = test_root("linked-outside-root");
        let outside = test_root("linked-outside-target");
        fs::create_dir_all(&root).unwrap();
        fs::create_dir_all(&outside).unwrap();
        fs::write(outside.join("secret.txt"), "secret").unwrap();
        std::os::unix::fs::symlink(&outside, root.join("escape")).unwrap();

        let entries =
            explore_list_blocking(root.to_string_lossy().into_owned(), String::new()).unwrap();
        let opened =
            explore_list_blocking(root.to_string_lossy().into_owned(), "escape".to_string());

        assert!(entries[0].is_dir);
        assert!(matches!(opened, Err(ExploreError::OutsideSession)));
        fs::remove_dir_all(root).unwrap();
        fs::remove_dir_all(outside).unwrap();
    }

    #[test]
    fn opening_a_folder_with_an_unknown_editor_is_refused() {
        let root = test_root("folder-editor-missing");
        fs::create_dir_all(root.join("apps")).unwrap();

        let result = explore_open_blocking(
            root.to_string_lossy().into_owned(),
            "apps".to_string(),
            false,
            Some("goodboy-test-no-such-editor".to_string()),
            None,
            None,
        );

        let error = result.expect_err("an unknown editor must fail");
        assert_eq!(
            serde_json::to_value(&error).unwrap()["kind"],
            "editor_unknown"
        );
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn opening_a_folder_without_an_editor_is_refused() {
        let root = test_root("folder-no-editor");
        fs::create_dir_all(root.join("apps")).unwrap();

        let result = explore_open_blocking(
            root.to_string_lossy().into_owned(),
            "apps".to_string(),
            false,
            None,
            None,
            None,
        );

        assert!(matches!(result, Err(ExploreError::NotFile)));
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn opening_a_folder_in_an_editor_refuses_a_path_outside_the_session() {
        let root = test_root("folder-outside");
        fs::create_dir_all(&root).unwrap();

        let result = explore_open_blocking(
            root.to_string_lossy().into_owned(),
            "../".to_string(),
            false,
            Some("goodboy-test-no-such-editor".to_string()),
            None,
            None,
        );

        assert!(matches!(result, Err(ExploreError::OutsideSession)));
        fs::remove_dir_all(root).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn an_editor_given_as_a_path_to_a_script_is_never_run() {
        use std::os::unix::fs::PermissionsExt;

        let root = test_root("folder-editor-run");
        fs::create_dir_all(root.join("apps/ledger-core")).unwrap();
        let record = root.join("record.txt");
        let editor = root.join("fake-editor.sh");
        fs::write(
            &editor,
            format!("#!/bin/sh\nprintf '%s' \"$1\" > '{}'\n", record.display()),
        )
        .unwrap();
        fs::set_permissions(&editor, fs::Permissions::from_mode(0o755)).unwrap();

        let result = explore_open_blocking(
            root.to_string_lossy().into_owned(),
            "apps/ledger-core".to_string(),
            false,
            Some(editor.to_string_lossy().into_owned()),
            None,
            None,
        );

        assert!(matches!(result, Err(ExploreError::Editor(_))));
        std::thread::sleep(std::time::Duration::from_millis(200));
        assert!(!record.exists());
        fs::remove_dir_all(root).unwrap();
    }
}
