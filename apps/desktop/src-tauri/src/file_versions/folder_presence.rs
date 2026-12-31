use super::folder_turns::FolderPathArgs;
use super::FileVersionsError;

#[tauri::command]
pub async fn file_versions_folder_presence(
    args: FolderPathArgs,
) -> Result<&'static str, FileVersionsError> {
    let _ = args.folder_path;
    Err(FileVersionsError::Io(std::io::Error::other(
        "not built yet",
    )))
}
