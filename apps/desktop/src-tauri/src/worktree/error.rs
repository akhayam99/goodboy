use super::files_in_the_way::files_in_the_way_sentence;
use crate::proc::git::GitError;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum WorktreeError {
    #[error("repository not found: {0}")]
    RepoNotFound(String),
    #[error("no git repository at {0}. start a repository for this project, then start a session")]
    NoRepository(String),
    #[error(
        "the git repository at {0} has no commits yet. make the first commit for this project, then start a session"
    )]
    NoCommit(String),
    #[error("git failed: {message}")]
    Git { message: String },
    #[error("{}", files_in_the_way_sentence(.files))]
    FilesInTheWay { files: Vec<String> },
    #[error(
        "The pull stopped halfway and may have left new files in this folder. Check git status in the terminal, then pull again."
    )]
    PullStoppedHalfway,
    #[error(
        "{branch} and {upstream} both have new commits. Merge or rebase {branch} in the terminal, then pull again."
    )]
    BothMoved { branch: String, upstream: String },
    #[error(
        "{branch} isn't linked to a branch on a remote. Push it or link it in the terminal, then pull again."
    )]
    NotLinked { branch: String },
    #[error("{code}")]
    Reason { code: String },
    #[error("{message}")]
    PlaceRefused {
        kind: &'static str,
        message: &'static str,
    },
    #[error(
        "the folder for worktrees isn't there: {place}. connect its disk, or change the folder in Settings, Storage"
    )]
    PlaceAway { place: String },
    #[error("choose the folder for worktrees again in Settings, Storage: {place}")]
    PlaceLostMark { place: String },
    #[error(
        "branch {branch} is already checked out at {path}. switch that worktree to another branch, or fork a new one instead"
    )]
    BranchInUse { branch: String, path: String },
    #[error(
        "branch {branch} exists neither in this repository nor on origin, so there is nothing to adopt. cut it as a new branch instead"
    )]
    BranchNotFound { branch: String },
    #[error(
        "a local branch {branch} already exists and differs from origin/{branch}. nothing was overwritten. rename or delete the local branch, or use the branch as it is"
    )]
    LocalBranchDiffers { branch: String },
    #[error("{branch} is not a branch name git accepts ({reason}). change the branch name template in the workspace settings")]
    InvalidBranchName { branch: String, reason: String },
    #[error("{reason}")]
    NotSigned { reason: String },
    #[error("{holder}")]
    FolderBusy { holder: String },
    #[error("a program is using this folder, so it stayed. Close that program and try again")]
    InUse,
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error(transparent)]
    ProjectsUnread(#[from] crate::db::DbError),
    #[error("invalid utf-8 in git output")]
    InvalidUtf8,
}

crate::util::impl_error_serialize!(WorktreeError);

impl From<crate::github::GithubError> for WorktreeError {
    fn from(error: crate::github::GithubError) -> Self {
        WorktreeError::Git {
            message: error.to_string(),
        }
    }
}

impl From<GitError> for WorktreeError {
    fn from(error: GitError) -> Self {
        match error {
            GitError::Spawn(inner) => WorktreeError::Io(inner),
            GitError::InvalidUtf8 => WorktreeError::InvalidUtf8,
            other => WorktreeError::Git {
                message: other.to_string(),
            },
        }
    }
}

impl WorktreeError {
    fn kind(&self) -> &'static str {
        match self {
            WorktreeError::RepoNotFound(_) => "repo_not_found",
            WorktreeError::NoRepository(_) => "no_repository",
            WorktreeError::NoCommit(_) => "no_commit",
            WorktreeError::Git { .. } => "git",
            WorktreeError::FilesInTheWay { .. } => "files_in_the_way",
            WorktreeError::PullStoppedHalfway => "pull_stopped_halfway",
            WorktreeError::BothMoved { .. } => "both_moved",
            WorktreeError::NotLinked { .. } => "not_linked",
            WorktreeError::Reason { .. } => "reason",
            WorktreeError::PlaceRefused { kind, .. } => kind,
            WorktreeError::PlaceAway { .. } | WorktreeError::PlaceLostMark { .. } => "place_away",
            WorktreeError::BranchInUse { .. } => "branch_in_use",
            WorktreeError::BranchNotFound { .. } => "branch_not_found",
            WorktreeError::LocalBranchDiffers { .. } => "local_branch_differs",
            WorktreeError::InvalidBranchName { .. } => "invalid_branch_name",
            WorktreeError::NotSigned { .. } => "not_signed",
            WorktreeError::FolderBusy { .. } => "folder_busy",
            WorktreeError::InUse => "in_use",
            WorktreeError::Io(_) => "io",
            WorktreeError::ProjectsUnread(_) => "projects_unread",
            WorktreeError::InvalidUtf8 => "invalid_utf8",
        }
    }
}
