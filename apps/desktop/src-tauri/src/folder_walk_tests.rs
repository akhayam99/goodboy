use std::io::BufRead;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{get_ipc_response, mock_builder, mock_context, noop_assets, INVOKE_KEY};
use tauri::webview::InvokeRequest;
use tauri::{State, Url, WebviewUrl, WebviewWindowBuilder};

use crate::folder_git::history::LookedAt;
use crate::publish::{publish_main, PublishError, PublishOutcome};
use crate::worktree_writer::{release_write_set, WriteSetEntry, WriterLeases};

const PROBE_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(20);
const ANSWER: &str = "@walk ";

#[derive(Deserialize)]
struct Asked {
    id: u64,
    command: String,
    args: Value,
}

#[derive(Serialize)]
struct Answered {
    id: u64,
    value: Option<Value>,
    error: Option<Value>,
}

#[tauri::command]
async fn worktree_write_set_release(
    state: State<'_, WriterLeases>,
    entries: Vec<WriteSetEntry>,
    holder: String,
) -> Result<Vec<String>, String> {
    Ok(release_write_set(&state.0, &entries, &holder))
}

#[tauri::command]
async fn project_publish_main(
    project_path: String,
    commit: String,
    looked_at: Option<Vec<LookedAt>>,
) -> Result<PublishOutcome, PublishError> {
    tauri::async_runtime::spawn_blocking(move || {
        publish_main(
            &project_path,
            &commit,
            &looked_at.unwrap_or_default(),
            None,
            PROBE_TIMEOUT,
        )
    })
    .await
    .expect("the push ends")
}

fn request_of(asked: &Asked) -> InvokeRequest {
    InvokeRequest {
        cmd: asked.command.clone(),
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: Url::parse("tauri://localhost").expect("the local address parses"),
        body: InvokeBody::Json(asked.args.clone()),
        headers: Default::default(),
        invoke_key: INVOKE_KEY.to_string(),
    }
}

#[test]
#[ignore = "the Rust half of the folder walk, run by pnpm walk:folder"]
fn answers_the_folder_walk() {
    crate::proc::orphan_sweep::end_at_once();
    let app = mock_builder()
        .manage(WriterLeases::default())
        .invoke_handler(tauri::generate_handler![
            worktree_write_set_release,
            project_publish_main,
            crate::worktree_writer::worktree_write_set_acquire,
            crate::worktree_writer::worktree_write_set_cancel,
            crate::worktree_writer::worktree_write_set_renew,
            crate::worktree_writer::worktree_writer_status,
            crate::project_folder::project_folder_create,
            crate::project_folder::project_folder_remove_empty,
            crate::publish::project_link_remote,
            crate::publish::project_unlink_remote,
            crate::repo::validate_git_repo,
            crate::repo::repo_identity,
            crate::repo::project_git_status,
            crate::folder_git::folder_git_probe,
            crate::folder_git::folder_git_author_name,
            crate::folder_git::folder_git_first_commit_plan,
            crate::folder_git::folder_git_make_first_commit,
            crate::folder_git::publish_plan::folder_git_publish_plan,
            crate::folder_git::publish_plan::folder_git_commit_all,
            crate::file_versions::folder_commands::file_versions_folder_prepare,
            crate::file_versions::folder_commands::file_versions_folder_status,
            crate::file_versions::folder_commands::file_versions_folder_begin,
            crate::file_versions::folder_commands::file_versions_folder_finalize,
            crate::file_versions::folder_commands::file_versions_folder_discard,
            crate::file_versions::folder_commands::file_versions_folder_list_staged,
            crate::file_versions::folder_commands::file_versions_folder_list_turns,
            crate::file_versions::folder_commands::file_versions_folder_check,
            crate::file_versions::folder_commands::file_versions_folder_restore,
            crate::file_versions::folder_commands::file_versions_folder_read,
            crate::file_versions::folder_commands::file_versions_folder_sessions,
            crate::file_versions::folder_commands::file_versions_folder_prune,
            crate::file_versions::folder_commands::file_versions_folder_size,
            crate::file_versions::folder_commands::file_versions_folder_forget,
            crate::file_versions::folder_presence::file_versions_folder_presence,
            crate::session_dir::session_dir_exists,
            crate::session_dir::session_dir_remove,
            crate::worktree::worktree_create,
            crate::worktree::worktree_status,
            crate::worktree::worktree_inspect,
            crate::worktree::worktree_list_registered,
            crate::worktree::worktree_git_common_dir,
            crate::worktree::worktree_git_dir,
            crate::worktree::worktree_orphans,
            crate::scratch_dir::scratch_dir_prepare,
            crate::worktree::worktree_list_branch_names,
            crate::worktree::worktree_list_local_branches,
            crate::worktree::worktree_carry_candidates,
            crate::worktree::worktree_setup_proposal,
            crate::worktree::worktree_repo_default_base_branch,
            crate::worktree::worktree_branch,
            crate::worktree::worktree_snapshot,
            crate::worktree::worktree_turn_files,
            crate::worktree::worktree_changed_files,
        ])
        .build(mock_context(noop_assets()))
        .expect("the app builds");
    let window = WebviewWindowBuilder::new(&app, "main", WebviewUrl::default())
        .build()
        .expect("the window builds");

    std::thread::scope(|scope| {
        for line in std::io::stdin().lock().lines() {
            let line = line.expect("the walk asks in lines");
            let asked: Asked = serde_json::from_str(&line).expect("the walk asks in JSON");
            let window = window.clone();
            scope.spawn(move || {
                let id = asked.id;
                let answered = match get_ipc_response(&window, request_of(&asked)) {
                    Ok(body) => Answered {
                        id,
                        value: Some(body.deserialize().expect("the answer is JSON")),
                        error: None,
                    },
                    Err(error) => Answered {
                        id,
                        value: None,
                        error: Some(error),
                    },
                };
                let json = serde_json::to_string(&answered).expect("the answer is plain data");
                println!("\n{ANSWER}{json}");
            });
        }
    });
}
