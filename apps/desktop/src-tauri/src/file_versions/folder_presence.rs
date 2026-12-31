use serde::Serialize;

use super::folder_turns::FolderPathArgs;
use super::FileVersionsError;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum FolderPresence {
    Present,
    Missing,
}

#[tauri::command]
pub async fn file_versions_folder_presence(
    args: FolderPathArgs,
) -> Result<FolderPresence, FileVersionsError> {
    let _ = args.folder_path;
    Err(FileVersionsError::Io(std::io::Error::other(
        "not built yet",
    )))
}
