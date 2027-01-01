mod acp;
mod app_paths;
mod app_platform;
mod app_quit;
mod artifact_folder;
mod artifact_mirror;
mod artifacts;
mod attachment;
mod attention;
mod aux_spawn;
mod bitbucket;
mod boot_breadcrumb;
mod bootstrap;
mod branch_cleanup;
mod branch_remote;
mod bridge;
mod browser;
mod budget;
mod calendar;
mod changelog_images;
mod chat;
mod chat_images;
mod code_folders;
mod code_lines;
mod codex_app_server;
mod codex_connectors;
mod codex_mcp;
mod codex_rollout;
mod config_export;
mod cursor_config;
mod cursor_mcp_auth;
mod custom_provider;
mod db;
mod db_recovery;
mod dropped_paths;
mod editor;
mod ended_work;
mod explore;
mod external_terminal;
#[cfg(all(test, unix))]
mod fake_cli;
mod figma_reach;
mod file_versions;
mod folder_git;
mod folder_runs;
mod folder_signals;
mod frame_protocol;
mod gh_allowlist;
mod github;
mod gitlab;
mod goodboy_ignore;
mod history;
mod history_graph;
mod ignore_file;
mod integration_credentials;
mod integrations;
mod jira;
mod last_crash;
mod launch_stamp;
mod linear;
mod live_child;
mod live_work;
mod local_image;
mod local_model;
mod logging;
#[cfg(all(test, unix))]
mod mac_and_linux_tests;
mod mail;
mod mail_sender;
mod mcp_claude_config;
mod mcp_read_allowlist;
mod meeting_recorder;
mod meeting_report;
mod monitor;
mod mount_port;
mod overlap;
mod path_env;
mod permissions;
mod platform;
mod proc;
mod process_group;
mod project_folder;
mod project_relocation;
mod project_scripts;
mod provider_commands;
mod provider_credentials;
mod provider_lifecycle;
mod provider_standing_log;
mod providers;
mod pty_ring;
mod publish;
mod push_guard;
mod query_bridge;
mod releases;
mod remote;
mod remote_auth;
mod remote_image;
mod remote_media;
mod remote_probe;
mod render_crash_log;
mod repo;
mod repo_clone;
mod repo_trust;
mod reproducible_dirs;
mod restart_marker;
mod scratch_dir;
mod scripts;
mod scroller_style;
mod secrets;
mod sentry;
mod session_dir;
mod settings_overrides;
mod slack;
mod speak;
mod step_end_log;
mod storage;
mod summarize;
mod terminal;
mod terminal_exit_mark;
mod terminal_foreground;
mod terminal_input_mode;
mod terminal_scrollback;
mod terminal_shell_hook;
mod thread_git;
mod tools_off;
mod transcribe;
mod turn;
mod turn_backlog;
mod turn_delivery;
mod turn_live;
mod turn_quiet;
mod update_offer;
mod usage_probe;
mod util;
mod voice;
mod voice_warm;
mod window_close;
mod window_heartbeat;
mod windows_shell;
mod work_ledger;
mod workflows;
mod worktree;
mod worktree_writer;

#[cfg(test)]
mod command_threading;

#[cfg(test)]
mod folder_walk_tests;
#[cfg(test)]
mod test_support;

#[cfg(target_os = "macos")]
mod app_menu;
#[cfg(target_os = "macos")]
mod fullscreen_escape;

#[cfg(target_os = "macos")]
fn suppress_webkit_media_remote() {
    use objc2::runtime::AnyObject;
    use objc2::{class, msg_send};
    unsafe {
        let defaults: *mut AnyObject = msg_send![class!(NSUserDefaults), standardUserDefaults];
        let key: *mut AnyObject = msg_send![
            class!(NSString),
            stringWithUTF8String: c"WebKitMediaRemoteEnabled".as_ptr()
        ];
        let no: i8 = 0;
        let _: () = msg_send![defaults, setBool: no, forKey: key];
    }
}

pub(crate) fn drain_child_processes(app: &tauri::AppHandle, is_app_exit: bool) {
    use tauri::Manager;
    if is_app_exit {
        turn::mark_exiting();
    }
    restart_marker::persist(app, &turn::live_run_ids(&app.state::<turn::TurnRegistry>()));
    ended_work::persist(app);
    stop_running_work(app);
    provider_lifecycle::shutdown(&app.state::<provider_lifecycle::ProviderLifecycleRegistry>());
    github::sign_in::shutdown();
    query_bridge::shutdown();
}

pub(crate) fn stop_running_work(app: &tauri::AppHandle) {
    use tauri::Manager;
    turn::shutdown(&app.state::<turn::TurnRegistry>());
    chat::shutdown(&app.state::<chat::ChatRegistry>());
    summarize::shutdown(&app.state::<summarize::SummarizeRegistry>());
    voice_warm::shutdown(&app.state::<std::sync::Arc<voice_warm::VoiceWarmRegistry>>());
    meeting_report::shutdown(&app.state::<meeting_report::MeetingReportRegistry>());
    repo_clone::shutdown(&app.state::<repo_clone::CloneRegistry>());
    scripts::shutdown(&app.state::<scripts::ScriptRegistry>());
    terminal::shutdown(
        &app.state::<terminal::TerminalRegistry>(),
        terminal::scrollback_dir_of(app).as_deref(),
    );
}

const WINDOW_REVEAL_FALLBACK: std::time::Duration = std::time::Duration::from_secs(3);

pub fn keep_libraries_to_the_system() {
    #[cfg(windows)]
    platform::library_search::keep_to_our_folder_and_the_system();
}

pub fn run_query_cli() -> Option<i32> {
    providers::once_allows::dispatch().or_else(query_bridge::run_cli)
}

#[cfg(feature = "query-program")]
pub fn run_agent_program() -> i32 {
    run_query_cli().unwrap_or_else(query_bridge::explain)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let database_path = db::resolve_db_path().unwrap_or_default();
    let Some(place) = platform::one_app::take(&database_path) else {
        return;
    };
    last_crash::install_panic_hook();
    launch_stamp::record();
    boot_breadcrumb::record("process-start", Some("start"));
    #[cfg(target_os = "macos")]
    suppress_webkit_media_remote();
    #[cfg(target_os = "macos")]
    platform::web_punctuation::keep_as_written();
    let database = match db::open() {
        Ok(database) => Some(database),
        Err(error) => {
            boot_breadcrumb::record("error", Some("error"));
            logging::early(format!(
                "[goodboy] the local database could not be opened: {}",
                logging::detail(&error)
            ));
            None
        }
    };
    if let Some(database) = &database {
        repo_trust::hydrate(&util::lock_or_recover(&database.0));
        worktree::hydrate_places(&util::lock_or_recover(&database.0));
    }
    let bridge_state = bridge::BridgeState::new();
    let turn_registry = turn::TurnRegistry::new();
    turn_live::install(turn_registry.live_turns());
    let chat_registry = chat::ChatRegistry::new();
    let summarize_registry = summarize::SummarizeRegistry::new();
    let meeting_report_registry = meeting_report::MeetingReportRegistry::new();
    let script_registry = scripts::ScriptRegistry::new();
    let terminal_registry = terminal::TerminalRegistry::new();
    let writer_leases = worktree_writer::WriterLeases::new();
    let provider_lifecycle_registry = provider_lifecycle::ProviderLifecycleRegistry::new();
    let linear_token_cache = linear::LinearTokenCache::new();
    let sentry_token_cache = sentry::SentryTokenCache::new();
    let gitlab_token_cache = gitlab::GitlabTokenCache::new();
    let jira_token_cache = jira::JiraTokenCache::new();
    let bitbucket_token_cache = bitbucket::BitbucketTokenCache::new();
    let slack_token_cache = slack::SlackTokenCache::new();

    let builder = tauri::Builder::default()
        .on_page_load(|webview, payload| {
            use tauri::Manager;
            if webview.label() == "main"
                && payload.event() == tauri::webview::PageLoadEvent::Started
            {
                calendar::alerts_commands::on_main_page_load(webview.app_handle());
            }
        })
        .on_permission_request(|webview, kind| browser::capture_answer_of(webview.label(), kind))
        .on_window_event(|window, event| {
            use tauri::Manager;
            window
                .app_handle()
                .state::<dropped_paths::DroppedPaths>()
                .record_window_event(event);
            if let tauri::WindowEvent::Moved(position) = event {
                if window.label() == calendar::alerts_window::CHIP_LABEL {
                    calendar::alerts_window::on_chip_moved(window, position);
                }
                return;
            }
            if let tauri::WindowEvent::Focused(is_focused) = event {
                voice::fn_key_focus_changed(window.app_handle(), window.label(), *is_focused);
                calendar::alerts_window::on_main_focus_changed(window);
                if *is_focused {
                    slack::reader::window_came_front(window.app_handle());
                }
                return;
            }
            if matches!(event, tauri::WindowEvent::CloseRequested { .. }) {
                window_close::arm(window.app_handle(), window.label());
                return;
            }
            if !matches!(event, tauri::WindowEvent::Destroyed) {
                return;
            }
            window
                .app_handle()
                .state::<window_close::CloseClaims>()
                .forget(window.label());
            browser::forget_window(window.app_handle(), window.label());
            slack::reader::window_left(window.app_handle(), window.label());
            window
                .app_handle()
                .state::<mail::watch::WatchSet>()
                .leave(window.label());
            if let Some(presence) = window
                .app_handle()
                .try_state::<meeting_recorder::presence::PresenceService>()
            {
                presence.window_destroyed(window.label());
            }
            if let Some(captures) = window
                .app_handle()
                .try_state::<std::sync::Arc<voice::Captures>>()
            {
                captures.cancel_window(window.label());
            }
            if let Some(reply) = window.app_handle().try_state::<speak::VoiceReply>() {
                reply.stop(window.label());
            }
            let app = window.app_handle();
            let survivors = app
                .windows()
                .keys()
                .filter(|label| label.as_str() != window.label())
                .count();
            if survivors == 0 {
                drain_child_processes(app, false);
            }
        })
        .on_webview_event(|webview, event| {
            use tauri::Manager;
            webview
                .app_handle()
                .state::<dropped_paths::DroppedPaths>()
                .record_webview_event(event);
        })
        .register_asynchronous_uri_scheme_protocol(
            frame_protocol::FRAME_SCHEME,
            frame_protocol::handle,
        )
        .register_asynchronous_uri_scheme_protocol(
            browser::local::LOCAL_SCHEME,
            browser::local::handle,
        )
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_notification::init());
    #[cfg(windows)]
    let builder = builder.plugin(platform::browser_keys::plugin());

    let builder = match database {
        Some(database) => builder.manage(database),
        None => builder,
    };

    builder
        .manage(bridge_state)
        .manage(turn_registry)
        .manage(chat_registry)
        .manage(writer_leases)
        .manage(summarize_registry)
        .manage(std::sync::Arc::new(voice_warm::VoiceWarmRegistry::new()))
        .manage(meeting_report_registry)
        .manage(repo_clone::CloneRegistry::new())
        .manage(script_registry)
        .manage(terminal_registry)
        .manage(provider_lifecycle_registry)
        .manage(linear_token_cache)
        .manage(sentry_token_cache)
        .manage(gitlab_token_cache)
        .manage(jira_token_cache)
        .manage(bitbucket_token_cache)
        .manage(slack_token_cache)
        .manage(slack::desk::SlackDesk::default())
        .manage(slack::reader::SlackReaders::default())
        .manage(frame_protocol::FrameStages::default())
        .manage(dropped_paths::DroppedPaths::default())
        .manage(window_close::CloseClaims::default())
        .manage(app_quit::QuitState::default())
        .manage(window_heartbeat::Heartbeats::default())
        .manage(browser::BrowserRegistry::default())
        .manage(browser::BrowserFavicons::default())
        .manage(browser::PageKeys::default())
        .manage(calendar::alerts_runner::CallAlerts::default())
        .manage(calendar::alerts_commands::ChipView::default())
        .manage(calendar::alerts_place::ChipPlace::default())
        .manage(mail::watch::WatchSet::default())
        .setup(move |app| {
            use tauri::Manager;
            logging::init(app.handle());
            place.is_drawn_by(app.handle());
            app.manage(place);
            query_bridge::start(app.handle().clone());
            let resumed = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                let state = resumed.state::<bridge::BridgeState>();
                bridge::resume(resumed.clone(), &state).await;
            });
            app.manage(match app_paths::data_dir() {
                Ok(dir) => browser::BrowserProfiles::under(dir),
                Err(error) => {
                    log::warn!("[browser] profile_dir_unavailable reason={error}");
                    browser::BrowserProfiles::unavailable()
                }
            });
            #[cfg(target_os = "macos")]
            if let Some(desk) = browser::passkey_desk_of(app.handle()) {
                app.manage(desk);
            }
            browser::start_lifecycle(app.handle().clone());
            browser::start_page_keys(app.handle().clone());
            let transcribe = transcribe::start(app.handle());
            let engine = transcribe.recorder_engine();
            app.manage(transcribe);
            app.manage(speak::start(app.handle()));
            app.manage(voice::start(app.handle()));
            voice::start_fn_key(app.handle());
            app.manage(meeting_recorder::start_recorder(app.handle(), engine));
            app.manage(meeting_recorder::start_presence(app.handle()));
            calendar::alerts_runner::start(
                app.handle().clone(),
                app.state::<calendar::alerts_runner::CallAlerts>()
                    .inner()
                    .clone(),
            );
            if !cfg!(debug_assertions) {
                window_heartbeat::start(
                    app.handle().clone(),
                    app.state::<window_heartbeat::Heartbeats>().inner().clone(),
                );
            }
            std::thread::spawn(history::clean_stale_copies);
            std::thread::spawn(browser::sweep_old_copies);
            if worktree::is_by_rename() {
                let trash_handle = app.handle().clone();
                std::thread::spawn(move || {
                    worktree::delete_left_trash(&trash_handle.state::<db::Db>().0);
                });
            }
            if let Some(dir) = terminal::scrollback_dir_of(app.handle()) {
                std::thread::spawn(move || {
                    terminal_scrollback::prune_stale(
                        &dir,
                        util::system_now(),
                        terminal_scrollback::STALE_AFTER,
                    );
                });
            }
            std::thread::spawn(|| {
                proc::reap::sweep_stale_turn_dirs(
                    &std::env::temp_dir(),
                    util::system_now(),
                    proc::reap::STALE_TURN_DIR_AGE,
                );
            });
            proc::orphan_sweep::start(app.handle().clone());
            #[cfg(target_os = "macos")]
            platform::person_press::install();
            #[cfg(target_os = "macos")]
            app_menu::install(app.handle())?;
            #[cfg(desktop)]
            app.handle().plugin(update_offer::plugin())?;
            let windows = app.webview_windows();
            if !windows.is_empty() {
                boot_breadcrumb::record("window-created", Some("ok"));
                for window in windows.values() {
                    #[cfg(target_os = "macos")]
                    fullscreen_escape::install(window);
                    let fallback = window.clone();
                    std::thread::spawn(move || {
                        std::thread::sleep(WINDOW_REVEAL_FALLBACK);
                        let _ = fallback.show();
                    });
                }
                boot_breadcrumb::record("webview-attached", Some("ok"));
            }
            Ok(())
        })
        .invoke_handler(browser::refuse_browser_pages(tauri::generate_handler![
            secrets::secret_set,
            secrets::secret_delete,
            calendar::commands::calendar_access_state,
            calendar::commands::calendar_request_access,
            calendar::commands::calendar_contacts_access_state,
            calendar::commands::calendar_contacts_request_access,
            calendar::commands::calendar_guest_photos,
            calendar::commands::calendar_list_calendars,
            calendar::commands::calendar_list_events,
            calendar::commands::calendar_ics_add,
            calendar::commands::calendar_ics_remove,
            calendar::alerts_commands::calendar_alerts_arm,
            calendar::alerts_commands::calendar_chip_show,
            calendar::alerts_commands::calendar_chip_header,
            calendar::alerts_commands::calendar_chip_hide,
            calendar::alerts_commands::calendar_chip_dismiss,
            calendar::alerts_commands::calendar_chip_view,
            calendar::alerts_commands::calendar_chip_resize,
            calendar::alerts_commands::calendar_chip_act,
            mail::commands::mail_connect,
            mail::commands::mail_forget,
            mail_sender::commands::mail_forget_logos,
            mail::commands::mail_list,
            mail::commands::mail_text,
            mail::commands::mail_watch,
            mail::commands::mail_put_draft,
            mail::commands::mail_mac_state,
            mail::commands::mail_mac_accounts,
            mail::commands::mail_mac_settings,
            meeting_recorder::commands::meeting_recorder_state,
            meeting_recorder::commands::meeting_recorder_segments,
            meeting_recorder::commands::meeting_recorder_start,
            meeting_recorder::commands::meeting_recorder_pause,
            meeting_recorder::commands::meeting_recorder_resume,
            meeting_recorder::commands::meeting_recorder_stop,
            meeting_recorder::commands::meeting_recorder_move_captures,
            meeting_recorder::commands::meeting_recorder_undo_move,
            meeting_recorder::commands::meeting_recorder_remove_lines,
            meeting_recorder::commands::meeting_recorder_restore_lines,
            meeting_recorder::presence::commands::call_presence_snapshot,
            meeting_recorder::presence::commands::call_presence_expect,
            meeting_recorder::presence::commands::call_presence_watch,
            transcribe::commands::transcribe_model_status,
            transcribe::commands::transcribe_model_retry,
            transcribe::commands::transcribe_model_cancel,
            transcribe::commands::transcribe_language,
            transcribe::commands::transcribe_set_language,
            speak::commands::voice_reply_status,
            speak::commands::voice_reply_speak,
            speak::commands::voice_reply_stop,
            speak::commands::voice_reply_model_download,
            speak::commands::voice_reply_model_cancel,
            speak::commands::voice_reply_model_remove,
            voice::commands::voice_capture_start,
            voice::commands::voice_capture_stop,
            voice::commands::voice_engine_warm,
            voice::commands::voice_capture_cancel,
            voice::commands::voice_capture_keep,
            voice::commands::voice_listen_start,
            voice::commands::voice_listen_pause,
            voice::commands::voice_listen_resume,
            voice::commands::voice_listen_stop,
            voice::commands::voice_listen_wait,
            voice::commands::voice_window_release,
            voice::commands::voice_mic_permission,
            editor::detect_editors,
            editor::detect_browsers,
            editor::open_in_editor,
            editor::open_file_in_workspace,
            editor::open_url,
            editor::open_privacy_settings,
            remote_image::fetch_remote_image,
            remote_image::load_tool_image,
            remote_image::probe_tool_media,
            remote_media::fetch_remote_media,
            local_image::local_image_read,
            releases::releases_list,
            releases::release_changelog,
            changelog_images::changelog_image,
            mail_sender::commands::mail_sender_logo,
            mail_sender::commands::mail_domain_age,
            explore::explore_list,
            explore::explore_read,
            explore::explore_open,
            boot_breadcrumb::boot_breadcrumb,
            app_platform::app_platform,
            launch_stamp::process_launch_stamp,
            last_crash::last_crash_write,
            last_crash::last_crash_claim,
            last_crash::last_crash_delete,
            db::db_exec,
            db_recovery::db_check_openable,
            db_recovery::db_move_aside,
            db::db_execute,
            db::db_create_migration_snapshot,
            db::db_vacuum,
            db::db_list_migration_snapshots,
            db::db_path,
            db::db_remove_migration_snapshot,
            db::db_restore_migration_snapshot,
            db::db_secure_files,
            db::db_select,
            db::db_transaction,
            db::db_wipe,
            bridge::bridge_start,
            bridge::bridge_status,
            bridge::bridge_command_result,
            bridge::bridge_revoke,
            bridge::bridge_interfaces,
            bridge::bridge_set_interfaces,
            bridge::bridge_phones,
            bridge::bridge_set_permissions,
            bridge::bridge_dismiss_merge_notice,
            bridge::bridge_revoke_phone,
            bridge::bridge_stop,
            bridge::bridge_cancel_code,
            bridge::bridge_note_phone_rule,
            bridge::bridge_pairing_decide,
            bridge::bridge_reset_pairing,
            bridge::bridge_link_qr,
            bridge::bridge_link_hint,
            bridge::publish::bridge_publish,
            artifact_folder::export_artifact_folder,
            artifact_mirror::artifact_mirror_write,
            artifact_mirror::artifact_mirror_pending,
            artifact_mirror::artifact_mirror_locate,
            artifact_mirror::artifact_mirror_reveal,
            artifact_mirror::artifact_mirror_path,
            artifact_mirror::artifact_mirror_open,
            artifact_mirror::artifact_mirror_open_root,
            artifact_mirror::artifact_mirror_measure,
            artifact_mirror::artifact_mirror_remove,
            frame_protocol::frame_stage,
            frame_protocol::frame_release,
            artifacts::export_artifact_to_file,
            session_dir::session_dir_remove,
            session_dir::session_dir_exists,
            scratch_dir::scratch_dir_prepare,
            scratch_dir::scratch_dir_remove,
            worktree::worktree_create,
            worktree::worktree_inspect,
            worktree::worktree_change_facts,
            worktree::worktree_list_registered,
            worktree::worktree_git_common_dir,
            cursor_mcp_auth::cursor_mcp_status,
            codex_mcp::codex_mcp_status,
            figma_reach::figma_reach,
            worktree::worktree_git_dir,
            worktree::worktree_remove_checked,
            worktree::worktree_detach_assessment,
            worktree::worktree_directory_size,
            worktree::worktree_tidy_goodboy,
            goodboy_ignore::goodboy_ignore_status,
            goodboy_ignore::goodboy_ignore_apply,
            worktree::worktree_orphans,
            worktree::worktree_place,
            worktree::worktree_place_prepare,
            worktree::worktree_places_reload,
            worktree::worktree_new_parent,
            worktree::worktree_carry_candidates,
            worktree::worktree_carry_into,
            worktree::worktree_folder_remove,
            worktree::worktree_folder_restore,
            storage::worktree_folder_facts,
            storage::disk_free,
            storage::app_data_usage,
            storage::cleanup::cleanup_scan,
            storage::cleanup::cleanup_trash,
            storage::cleanup::cleanup_restore,
            worktree::worktree_cleanup_trash,
            worktree::worktree_cleanup_restore,
            worktree::worktree_cleanup_discard,
            storage::reveal_in_file_manager,
            storage::other_tools::other_tools_scan,
            storage::other_tools::other_tools_cancel,
            worktree::worktree_remote_url,
            worktree::worktree_diff,
            worktree::worktree_diff_file,
            worktree::worktree_diff_files,
            worktree::worktree_file_sides,
            worktree::worktree_save_viewed,
            worktree::worktree_uncommitted_files,
            worktree::worktree_commit_files,
            worktree::worktree_undo_commit,
            worktree::worktree_undo_candidate,
            worktree::worktree_candidate_landings,
            worktree::worktree_restore_file,
            worktree::worktree_put_back_file,
            worktree::worktree_diff_since_viewed,
            worktree::worktree_grep_word,
            worktree::worktree_changed_files,
            worktree::worktree_setup_proposal,
            worktree::worktree_deps_check,
            worktree::worktree_deps_unlink,
            worktree::worktree_snapshot,
            worktree::worktree_turn_files,
            worktree::worktree_commits,
            worktree::worktree_is_ancestor,
            worktree::worktree_abort_rebase,
            worktree::worktree_start_rebase,
            worktree::worktree_continue_rebase,
            worktree::worktree_rebase_conflicts,
            worktree::worktree_commit_range,
            worktree::worktree_blame_line,
            worktree::worktree_remote_head,
            worktree::worktree_diff_commit,
            worktree::worktree_diff_range,
            worktree::worktree_scratch_add,
            worktree::worktree_scratch_remove,
            history::history_plan_predict,
            history::history_plan_try,
            history::history_plan_run,
            history::history_live_edit,
            history::history_remote_lease,
            history_graph::history_graph,
            history::history_plan_apply,
            history::history_restore,
            history::history_backups_list,
            history::history_backup_create,
            history::history_backup_facts,
            history::history_git_supported,
            history::history_rebase_plan,
            history::history_origin_ahead,
            history::history_rewriter_prepare,
            history::history_rewriter_collect,
            history::history_copy_discard,
            history::resolve_copy_prepare,
            history::history_copy_git_dirs,
            worktree::worktree_diff_working,
            worktree::worktree_branch,
            worktree::worktree_status,
            worktree::worktree_lead_edit_apply,
            worktree::worktree_lead_edit_undo,
            branch_remote::worktree_sync_branch_ref,
            thread_git::worktree_fetch_origin_branch,
            thread_git::worktree_fix_on_origin,
            thread_git::worktree_locate_fix,
            thread_git::worktree_origin_commits_touching,
            worktree::checkout_fast_forward,
            worktree::checkout_update_base,
            worktree::repo_base_divergence,
            worktree::worktree_list_local_branches,
            worktree::worktree_list_branch_names,
            worktree::worktree_repo_default_base_branch,
            worktree::worktree_branch_merge_state,
            branch_cleanup::branch_delete_checked,
            branch_cleanup::branch_restore,
            branch_cleanup::branch_forget_deleted,
            branch_cleanup::branch_head_sha,
            branch_cleanup::branch_rename_checked,
            branch_cleanup::project_branches,
            worktree::worktree_change_branch,
            worktree::worktree_branch_holder,
            worktree::worktree_list_remote_branches,
            worktree::worktree_fetch_remote_branches,
            worktree::worktree_remote_branch_state,
            worktree::worktree_use_remote_commits,
            worktree::worktree_integrate_candidate,
            worktree::worktree_quarantine_candidate,
            worktree::worktree_split_candidates,
            providers::refresh_provider_status,
            providers::refresh_cursor_status,
            providers::refresh_codex_status,
            providers::refresh_gemini_status,
            providers::refresh_copilot_status,
            providers::refresh_opencode_status,
            providers::refresh_openrouter_status,
            providers::refresh_moonshot_status,
            providers::check_provider_auth,
            providers::test_connection::provider_test_connection,
            provider_standing_log::log_provider_standing,
            render_crash_log::log_render_crash,
            step_end_log::log_step_end,
            provider_credentials::provider_api_key_validate,
            custom_provider::custom_provider_probe,
            acp::probe::acp_agent_probe,
            provider_lifecycle::provider_lifecycle_run,
            provider_lifecycle::provider_lifecycle_write,
            provider_lifecycle::provider_lifecycle_resize,
            provider_lifecycle::provider_lifecycle_cancel,
            external_terminal::open_command_in_external_terminal,
            external_terminal::open_in_external_terminal,
            external_terminal::detect_terminals,
            turn::turn_spawn,
            turn::turn_cancel,
            turn::turn_attach,
            turn::turn_release,
            restart_marker::restart_prepare,
            restart_marker::restart_abort,
            repo_trust::repo_trust_apply,
            repo_trust::repo_trust_inspect,
            turn::turn_list_live,
            turn::turn_launch_id,
            turn::turn_quiet,
            live_work::live_work,
            overlap::overlap_read,
            window_close::window_close_claim,
            app_quit::app_quit_claim,
            app_quit::app_quit_confirm,
            app_quit::app_quit_held,
            app_quit::app_quit_stopped,
            window_heartbeat::window_heartbeat,
            turn::turn_delivery_lookup,
            chat::chat_turn,
            chat::chat_cancel,
            chat::chat_confined_provider,
            code_lines::code_lines_read,
            chat::ask_turn,
            chat_images::chat_attachment_write,
            chat_images::chat_attachment_read,
            chat_images::chat_attachments_remove,
            chat_images::chat_attachments_prune,
            worktree_writer::worktree_writer_acquire,
            worktree_writer::worktree_writer_release,
            worktree_writer::worktree_writer_cancel,
            worktree_writer::worktree_writer_abandon,
            worktree_writer::worktree_writer_status,
            worktree_writer::worktree_write_set_acquire,
            worktree_writer::worktree_write_set_release,
            worktree_writer::worktree_write_set_cancel,
            worktree_writer::worktree_write_set_renew,
            proc::orphan_sweep::orphans_sweep_wait,
            query_bridge::query_bridge_serving,
            query_bridge::project::project_materialize_result,
            query_bridge::tool_need::tool_need_answer,
            query_bridge::mount::mount_command_result,
            attachment::attachment_write,
            attachment::attachment_read,
            attachment::attachment_delete,
            attachment::attachment_read_dropped,
            attachment::attachment_cleanup_orphans,
            file_versions::file_versions_begin_snapshot,
            file_versions::file_versions_finalize_snapshot,
            file_versions::file_versions_list_staged_snapshots,
            file_versions::file_versions_restore,
            file_versions::file_versions_delete,
            file_versions::file_versions_purge_session,
            file_versions::folder_commands::file_versions_folder_prepare,
            file_versions::folder_commands::file_versions_folder_status,
            file_versions::folder_commands::file_versions_folder_begin,
            file_versions::folder_commands::file_versions_folder_finalize,
            file_versions::folder_commands::file_versions_folder_discard,
            file_versions::folder_commands::file_versions_folder_list_staged,
            file_versions::folder_commands::file_versions_folder_list_turns,
            file_versions::folder_commands::file_versions_folder_check,
            file_versions::folder_commands::file_versions_folder_restore,
            file_versions::folder_commands::file_versions_folder_read,
            file_versions::folder_commands::file_versions_folder_sessions,
            file_versions::folder_commands::file_versions_folder_prune,
            file_versions::folder_commands::file_versions_folder_size,
            file_versions::folder_commands::file_versions_folder_forget,
            file_versions::folder_presence::file_versions_folder_presence,
            summarize::summarize_session,
            summarize::summarize_cancel,
            voice_warm::voice_warm_start,
            voice_warm::voice_warm_ask,
            voice_warm::voice_warm_close,
            voice_warm::voice_warm_cancel,
            meeting_report::meeting_report_run,
            meeting_report::meeting_report_cancel,
            codex_rollout::codex_rollout_context,
            codex_rollout::codex_rate_limits_latest,
            usage_probe::claude_usage_probe,
            codex_app_server::codex_rate_limits_probe,
            codex_app_server::codex_consume_reset_credit,
            repo::validate_git_repo,
            repo::project_git_status,
            repo::project_fetch,
            remote_probe::project_remote_probe,
            publish::project_link_remote,
            publish::project_unlink_remote,
            bootstrap::bootstrap_prepare,
            bootstrap::bootstrap_apply,
            bootstrap::bootstrap_clear_root,
            bootstrap::bootstrap_align_main,
            bootstrap::bootstrap_recover,
            bootstrap::bootstrap_rollback,
            publish::project_publish_main,
            repo::repo_init,
            project_folder::project_folder_create,
            project_folder::project_folder_remove_empty,
            repo::scan_child_repos,
            code_folders::find_code_folders,
            repo_clone::clone_probe,
            repo_clone::clone_repository,
            repo_clone::clone_cancel,
            repo_clone::clone_free_destination,
            folder_git::folder_git_first_commit_plan,
            folder_git::folder_git_make_first_commit,
            folder_git::folder_git_author_name,
            folder_git::folder_git_probe,
            folder_git::publish_plan::folder_git_publish_plan,
            folder_git::publish_plan::folder_git_commit_all,
            folder_signals::read_folder_signals,
            repo::repo_identity,
            repo::find_moved_projects,
            project_relocation::project_relocate,
            project_relocation::project_relocation_undo,
            budget::budget_rule_upsert,
            budget::budget_rule_list,
            budget::budget_rule_delete,
            budget::session_budget_set,
            budget::session_budget_get,
            budget::session_budget_clear,
            budget::budget_alerts_list,
            budget::budget_alert_dismiss,
            budget::budget_emit_alerts,
            budget::check_provider_budget,
            budget::provider_budget_overview,
            project_scripts::project_scripts_scan,
            scripts::workspace_script_run,
            scripts::workspace_script_run_adhoc,
            scripts::workspace_script_list_live,
            scripts::workspace_script_snapshot,
            scripts::workspace_script_cancel,
            terminal::terminal_open,
            terminal::terminal_list_live,
            terminal::terminal_snapshot,
            terminal::terminal_write,
            terminal::terminal_resize,
            terminal::terminal_close,
            proc::ledger::process_ledger_list,
            monitor::monitor_snapshot,
            monitor::stop::monitor_stop,
            monitor::watched::monitor_watched_ports,
            monitor::disk::monitor_disk,
            workflows::workflow_list,
            workflows::workflows_for_session,
            workflows::step_def_list,
            workflows::step_def_upsert,
            workflows::step_def_delete,
            workflows::workspaces_with_unread,
            attention::workspaces_attention,
            permissions::permission_rule_list,
            permissions::permission_rule_upsert,
            permissions::permission_rule_delete,
            permissions::permission_audit_list,
            permissions::permission_audit_insert,
            permissions::permission_audit_retry_enqueue,
            permissions::permission_audit_retry_drain,
            permissions::permission_audit_retry_update,
            permissions::permission_audit_retry_delete,
            settings_overrides::get_workspace_overrides,
            settings_overrides::patch_workspace_overrides,
            settings_overrides::get_session_overrides,
            scroller_style::system_scroller_style,
            config_export::config_export_preview,
            config_export::config_export_write,
            config_export::config_import_preview,
            config_export::config_import_apply,
            github::gh_status,
            github::gh_set_token,
            github::gh_clear_token,
            github::gh_run,
            github::create_issue::github_create_issue,
            github::create_issue::github_issue_places,
            github::git_push,
            github::git_push_with_lease,
            proc::cancel::proc_cancel,
            remote::git_remote_names,
            github::gh_pr_diff,
            integration_credentials::integration_credentials_adopt,
            integration_credentials::integration_credential_forget,
            integration_credentials::integration_credential_has_secret,
            integration_credentials::integration_binding_replace_secret,
            linear::linear_validate_connection,
            linear::key_proof::linear_key_proof,
            linear::linear_connect,
            linear::linear_fetch_assigned_issues,
            linear::linear_fetch_issue,
            linear::linear_fetch_issues_by_ids,
            linear::linear_search_issues,
            linear::linear_fetch_team_keys,
            linear::linear_fetch_issue_comments,
            linear::linear_create_comment,
            linear::linear_update_issue,
            linear::linear_fetch_team_states,
            linear::linear_update_issue_state,
            linear::linear_fetch_team_members,
            linear::linear_update_issue_assignee,
            linear::create_issue::linear_create_issue,
            linear::create_issue::linear_issue_places,
            linear::create_issue::linear_issue_people,
            integrations::new_issue::issues_made_from,
            sentry::sentry_validate_connection,
            sentry::sentry_connect,
            sentry::sentry_list_organizations,
            sentry::sentry_list_projects,
            sentry::sentry_list_code_mappings,
            sentry::sentry_fetch_issues,
            sentry::sentry_fetch_issue,
            sentry::sentry_resolve_short_id,
            sentry::sentry_fetch_issue_detail,
            gitlab::gitlab_validate_connection,
            gitlab::gitlab_token_proof,
            github::account_proof::gh_account_proof,
            github::install::gh_install,
            github::install::gh_install_way,
            github::sign_in::gh_sign_in_start,
            github::sign_in::gh_sign_in_wait,
            github::sign_in::gh_sign_in_cancel,
            gitlab::gitlab_connect,
            gitlab::gitlab_fetch_assigned_issues,
            gitlab::gitlab_fetch_issue,
            gitlab::gitlab_fetch_issues,
            gitlab::gitlab_search_issues,
            gitlab::gitlab_update_issue,
            gitlab::gitlab_create_issue_note,
            gitlab::gitlab_list_issue_discussions,
            gitlab::gitlab_reply_to_issue_discussion,
            gitlab::create_issue::gitlab_create_issue,
            gitlab::create_issue::gitlab_issue_places,
            gitlab::create_issue::gitlab_issue_people,
            gitlab::gitlab_fetch_assigned_mrs,
            gitlab::gitlab_mr_for_branch,
            gitlab::gitlab_create_mr,
            gitlab::gitlab_merge_mr,
            gitlab::gitlab_cancel_auto_merge,
            gitlab::gitlab_mr_diff,
            gitlab::gitlab_mr_diff_refs,
            gitlab::gitlab_create_mr_discussion,
            gitlab::gitlab_create_mr_note,
            gitlab::gitlab_list_mr_discussions,
            gitlab::gitlab_reply_to_mr_discussion,
            gitlab::gitlab_resolve_mr_discussion,
            gitlab::gitlab_mr_approval_state,
            gitlab::gitlab_approve_mr,
            gitlab::gitlab_unapprove_mr,
            gitlab::gitlab_update_mr_state,
            gitlab::gitlab_update_mr,
            gitlab::gitlab_get_mr,
            gitlab::gitlab_project_merge_methods,
            gitlab::gitlab_search_project_users,
            gitlab::gitlab_project_branches,
            gitlab::gitlab_mr_pipeline_jobs,
            gitlab::gitlab_mr_commits,
            jira::jira_validate_connection,
            jira::jira_connect,
            jira::jira_list_projects,
            jira::jira_list_issues,
            jira::jira_search_issues,
            jira::jira_get_issue,
            jira::jira_get_issues,
            jira::jira_list_comments,
            jira::jira_create_comment,
            jira::jira_update_issue,
            jira::jira_set_assignee,
            jira::jira_list_assignable_users,
            jira::jira_list_transitions,
            jira::jira_transition_issue,
            jira::create_issue::jira_create_issue,
            jira::create_issue::jira_issue_places,
            jira::create_issue::jira_issue_people,
            jira::create_issue::jira_issue_kind,
            bitbucket::bitbucket_validate_connection,
            bitbucket::token_proof::bitbucket_token_proof,
            bitbucket::bitbucket_connect,
            bitbucket::bitbucket_list_pull_requests,
            bitbucket::bitbucket_get_pull_request,
            bitbucket::bitbucket_pull_request_diff,
            bitbucket::bitbucket_list_pull_request_comments,
            bitbucket::bitbucket_list_pull_request_statuses,
            bitbucket::bitbucket_pull_request_for_branch,
            bitbucket::bitbucket_approve_pull_request,
            bitbucket::bitbucket_unapprove_pull_request,
            bitbucket::bitbucket_request_changes,
            bitbucket::bitbucket_unrequest_changes,
            bitbucket::bitbucket_merge_pull_request,
            bitbucket::bitbucket_update_pull_request,
            bitbucket::bitbucket_search_workspace_members,
            bitbucket::bitbucket_list_pull_request_commits,
            bitbucket::bitbucket_decline_pull_request,
            bitbucket::bitbucket_create_pull_request_comment,
            bitbucket::bitbucket_reply_to_pull_request_comment,
            slack::slack_validate_connection,
            slack::token_proof::slack_token_proof,
            slack::slack_connect,
            slack::slack_list_channels,
            slack::slack_list_thread_heads,
            slack::slack_get_thread,
            slack::slack_get_permalink,
            slack::find_reply::slack_has_reply,
            slack::slack_list_users,
            slack::slack_post_reply,
            slack::slack_add_reaction,
            slack::remove_reaction::slack_remove_reaction,
            slack::reader::slack_reader_watch,
            slack::reader::slack_reader_open_thread,
            slack::reader::slack_snapshot,
            slack::reader::public::slack_public_channels,
            slack::reader::public::slack_public_thread,
            browser::commands::browser_tab_open,
            browser::commands::browser_tab_open_local,
            browser::commands::browser_tab_place,
            browser::commands::browser_tab_show,
            browser::commands::browser_tab_hide,
            browser::commands::browser_tab_navigate,
            browser::commands::browser_tab_navigate_local,
            browser::commands::browser_tab_reload,
            browser::commands::browser_tab_reload_from_origin,
            browser::commands::browser_data_clear,
            browser::commands::browser_tab_trail,
            browser::commands::browser_site_data_list,
            browser::commands::browser_site_data_clear_records,
            browser::commands::browser_profile_isolation,
            browser::commands::browser_tab_stop,
            browser::commands::browser_find,
            browser::commands::browser_history_state,
            browser::commands::browser_page_keys,
            browser::commands::browser_favicon,
            browser::commands::browser_page_links,
            browser::commands::browser_page_text,
            browser::commands::browser_console_read,
            browser::commands::browser_pick,
            browser::commands::browser_element_snapshot,
            browser::commands::browser_tab_back,
            browser::commands::browser_tab_forward,
            browser::commands::browser_tab_passkey_dismiss,
            browser::commands::browser_tab_passkey_choose,
            browser::commands::browser_tab_passkey_ask_again,
            browser::commands::browser_passkey_list,
            browser::commands::browser_passkey_remove,
            browser::commands::browser_tab_inspectable,
            browser::commands::browser_user_agent,
            browser::commands::browser_tab_close,
            browser::commands::browser_tab_list,
            browser::commands::browser_tab_lend,
            browser::act::commands::browser_act_answer,
            browser::commands::browser_tab_take_back,
            browser::commands::browser_site_refuse,
            browser::commands::browser_cover_end,
            browser::commands::browser_site_answers,
            browser::commands::browser_tab_lends,
            browser::commands::browser_session_close,
            browser::tab_rows::browser_tab_rows_list,
            browser::tab_rows::browser_workspace_tab_rows_list,
            browser::tab_rows::browser_tab_row_save,
            browser::tab_rows::browser_tab_rows_reorder,
            browser::tab_rows::browser_tab_row_delete,
            browser::tab_rows::browser_session_tab_rows_delete,
            browser::tab_rows::browser_stale_tab_sessions,
            browser::visit_rows::browser_visits_list,
            browser::tab_rows::browser_tab_row_pin,
            browser::tab_rows::browser_tab_row_unpin,
        ]))
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen {
                has_visible_windows: false,
                ..
            } = event
            {
                window_close::reveal_main(app);
                return;
            }
            if matches!(
                event,
                tauri::RunEvent::ExitRequested { .. } | tauri::RunEvent::Exit
            ) {
                calendar::alerts_window::keep_place(app);
                if let Some(recorder) = tauri::Manager::try_state::<meeting_recorder::Recorder>(app)
                {
                    recorder.shutdown();
                }
                if let Some(transcribe) = tauri::Manager::try_state::<transcribe::Transcribe>(app) {
                    transcribe.shutdown();
                }
                if let Some(reply) = tauri::Manager::try_state::<speak::VoiceReply>(app) {
                    reply.shutdown();
                }
                drain_child_processes(app, true);
            }
            if matches!(event, tauri::RunEvent::Exit) {
                if let Some(place) = tauri::Manager::try_state::<platform::one_app::Place>(app) {
                    place.leave();
                }
            }
        });
}
