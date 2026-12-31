use serde::Deserialize;

use super::{FirstCommit, FirstCommitPlan, FolderGitError};

const NOT_BUILT_YET: &str = "not built yet";

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CommitAllAuthor {
    pub name: String,
    pub email: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CommitAllArgs {
    pub path: String,
    pub include: Vec<String>,
    pub leave_out: Vec<String>,
    pub message: String,
    pub author: Option<CommitAllAuthor>,
}

#[tauri::command]
pub async fn folder_git_publish_plan(path: String) -> Result<FirstCommitPlan, FolderGitError> {
    let _ = path;
    Err(FolderGitError::Refused {
        code: NOT_BUILT_YET,
    })
}

#[tauri::command]
pub async fn folder_git_commit_all(args: CommitAllArgs) -> Result<FirstCommit, FolderGitError> {
    let CommitAllArgs {
        path,
        include,
        leave_out,
        message,
        author,
    } = args;
    let signer = author.map(|CommitAllAuthor { name, email }| (name, email));
    let _ = (path, include, leave_out, message, signer);
    Err(FolderGitError::Refused {
        code: NOT_BUILT_YET,
    })
}
