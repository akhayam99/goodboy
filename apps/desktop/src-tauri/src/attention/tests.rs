use super::*;
use crate::test_support::migrated_connection;
use serde_json::Value;

const PARITY: &str = include_str!("parity.json");

fn parity() -> Value {
    serde_json::from_str(PARITY).expect("parity fixture parses")
}

fn text<'a>(value: &'a Value, key: &str) -> &'a str {
    value[key].as_str().expect("fixture text")
}

fn flag(value: &Value, key: &str) -> bool {
    value[key].as_bool().expect("fixture flag")
}

fn number(value: &Value, key: &str) -> i64 {
    value[key].as_i64().expect("fixture number")
}

fn tone_name(tone: Tone) -> &'static str {
    match tone {
        Tone::Danger => "danger",
        Tone::Warning => "warning",
    }
}

fn kind_name(kind: Kind) -> &'static str {
    match kind {
        Kind::Error => "error",
        Kind::HumanInput => "human-input",
        Kind::Other => "other",
    }
}

fn add_workspace(conn: &Connection, id: &str) {
    conn.execute(
        "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?1, ?1, ?1, 1, 1)",
        [id],
    )
    .unwrap();
}

struct Seed<'a> {
    workspace: &'a str,
    session: &'a str,
    state_kind: &'a str,
    branch: &'a str,
}

fn add_session(conn: &Connection, seed: &Seed) {
    let mount = format!("mount-{}", seed.session);
    conn.execute(
        "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at, active_mount_id)
         VALUES (?1, ?2, 'Ship the ledger sync', ?3, 1, 1, NULL)",
        rusqlite::params![seed.session, seed.workspace, seed.state_kind],
    )
    .unwrap();
    conn.execute(
        "INSERT INTO session_worktrees (id, session_id, branch, created_at) VALUES (?1, ?2, ?3, 1)",
        rusqlite::params![mount, seed.session, seed.branch],
    )
    .unwrap();
    conn.execute(
        "UPDATE sessions SET active_mount_id = ?1 WHERE id = ?2",
        rusqlite::params![mount, seed.session],
    )
    .unwrap();
}

fn add_running_agent(conn: &Connection, session: &str) {
    conn.execute(
        "INSERT INTO agents (id, session_id, ordinal, name, status) VALUES (?1, ?2, 0, 'Builder', 'running')",
        rusqlite::params![format!("agent-{session}"), session],
    )
    .unwrap();
}

fn add_questions(conn: &Connection, session: &str, status: &str, count: i64) {
    for index in 0..count {
        conn.execute(
            "INSERT INTO open_questions (id, session_id, text, status, created_at)
             VALUES (?1, ?2, ?1, ?3, 1)",
            rusqlite::params![format!("q-{session}-{status}-{index}"), session, status],
        )
        .unwrap();
    }
}

fn add_threads(
    conn: &Connection,
    session: &str,
    origin: &str,
    state: &str,
    reason: &str,
    count: i64,
) {
    for index in 0..count {
        conn.execute(
            "INSERT INTO resolve_threads (id, session_id, thread_id, origin_kind, state, state_reason, created_at, updated_at)
             VALUES (?1, ?2, ?1, ?3, ?4, ?5, 1, 1)",
            rusqlite::params![format!("t-{session}-{origin}-{state}-{index}"), session, origin, state, reason],
        )
        .unwrap();
    }
}

fn add_link(conn: &Connection, mount: &str, state: &str, merged_at: Option<i64>, snapshot: &str) {
    conn.execute(
        "INSERT INTO mount_pr_links (id, mount_id, provider, host, repo_slug, pr_number, head_branch, url, state, snapshot_json, last_observed_at, created_at, updated_at, merged_at)
         VALUES (?1, ?2, 'github', 'github.com', 'harborline/ledger-core', 7, 'ak/feat', 'https://example.test/7', ?3, ?4, 1, 1, 1, ?5)",
        rusqlite::params![format!("link-{mount}"), mount, state, snapshot, merged_at],
    )
    .unwrap();
}

fn add_request(conn: &Connection, session: &str, state: &str, snapshot: &str) {
    add_link(conn, &format!("mount-{session}"), state, None, snapshot);
}

fn add_extra_mount(conn: &Connection, session: &str, index: usize) -> String {
    let mount = format!("mount-{session}-{index}");
    conn.execute(
        "INSERT INTO session_worktrees (id, session_id, branch, created_at) VALUES (?1, ?2, 'ak/other', 1)",
        rusqlite::params![mount, session],
    )
    .unwrap();
    mount
}

fn add_agent_at(
    conn: &Connection,
    session: &str,
    name: &str,
    status: &str,
    finished_at: Option<i64>,
    started_at: Option<i64>,
) {
    conn.execute(
        "INSERT INTO agents (id, session_id, ordinal, name, status, last_finished_at, started_at)
         VALUES (?1, ?2, 1, ?1, ?3, ?4, ?5)",
        rusqlite::params![
            format!("{name}-{session}"),
            session,
            status,
            finished_at,
            started_at
        ],
    )
    .unwrap();
}

fn seed_settle(conn: &Connection, session: &str, settle: &Value, is_errored: bool) {
    let requests = settle["requests"].as_array().expect("fixture requests");
    for (index, request) in requests.iter().enumerate() {
        let mount = match index {
            0 => format!("mount-{session}"),
            _ => add_extra_mount(conn, session, index),
        };
        if let Some(state) = request["state"].as_str() {
            add_link(conn, &mount, state, request["mergedAt"].as_i64(), "{}");
        }
    }
    if is_errored {
        add_agent_at(
            conn,
            session,
            "failed",
            "failed",
            settle["failedAt"].as_i64(),
            None,
        );
    }
    if let Some(started_at) = settle["agentStartedAt"].as_i64() {
        add_agent_at(
            conn,
            session,
            "followup",
            "completed",
            None,
            Some(started_at),
        );
    }
}

fn seed_case(conn: &Connection, case: &Value) {
    let session = &case["session"];
    let facts = &case["facts"];
    let branch = match flag(session, "isBranchless") {
        true => "",
        false => "ak/feat",
    };
    add_workspace(conn, "ws-harborline");
    add_session(
        conn,
        &Seed {
            workspace: "ws-harborline",
            session: "s-1",
            state_kind: match flag(session, "isErrored") {
                true => "error",
                false => "idle",
            },
            branch,
        },
    );
    if flag(session, "isLive") {
        add_running_agent(conn, "s-1");
    }
    add_questions(conn, "s-1", "open", number(facts, "openQuestions"));
    add_threads(
        conn,
        "s-1",
        "review_comment",
        "needs_answer",
        "",
        number(facts, "fixNeedsYou"),
    );
    add_threads(
        conn,
        "s-1",
        "review_comment",
        "failed",
        "publication_failed:network",
        number(facts, "pushFailed"),
    );
    if flag(facts, "isCiFailing") {
        add_request(conn, "s-1", "open", "{\"checks\":\"failure\"}");
    }
    if !case["settle"].is_null() {
        seed_settle(conn, "s-1", &case["settle"], flag(session, "isErrored"));
    }
}

fn rows_of(conn: &Connection) -> Vec<WorkspaceAttentionRow> {
    workspace_attention(conn).unwrap()
}

fn codes(row: &WorkspaceAttentionRow) -> Vec<&'static str> {
    row.reasons.clone()
}

#[test]
fn the_reason_table_is_the_one_the_front_end_test_reads() {
    let fixture = parity();
    let listed: Vec<(String, String, String)> = fixture["reasons"]
        .as_array()
        .unwrap()
        .iter()
        .map(|entry| {
            (
                text(entry, "reason").to_string(),
                text(entry, "tone").to_string(),
                text(entry, "kind").to_string(),
            )
        })
        .collect();
    let counted: Vec<(String, String, String)> = REASONS
        .iter()
        .map(|reason| {
            (
                reason.code.to_string(),
                tone_name(reason.tone).to_string(),
                kind_name(reason.kind).to_string(),
            )
        })
        .collect();

    assert_eq!(counted, listed);
}

#[test]
fn a_memory_only_reason_is_never_one_sql_counts() {
    let fixture = parity();
    let memory_only: Vec<&str> = fixture["memoryOnly"]
        .as_array()
        .unwrap()
        .iter()
        .map(|reason| reason.as_str().unwrap())
        .collect();

    assert_eq!(memory_only.len(), 13);
    for reason in REASONS.iter() {
        assert!(!memory_only.contains(&reason.code), "{}", reason.code);
    }
}

#[test]
fn every_parity_case_counts_what_the_front_end_counts() {
    let fixture = parity();
    for case in fixture["cases"].as_array().unwrap() {
        let conn = migrated_connection();
        seed_case(&conn, case);
        let rows = rows_of(&conn);
        let name = text(case, "name");

        if flag(case, "isCounted") {
            assert_eq!(rows.len(), 1, "{name}");
            assert_eq!(rows[0].count, 1, "{name}");
            assert_eq!(rows[0].tone, text(case, "tone"), "{name}");
            let expected: Vec<&str> = case["reasons"]
                .as_array()
                .unwrap()
                .iter()
                .map(|reason| reason.as_str().unwrap())
                .collect();
            assert_eq!(codes(&rows[0]), expected, "{name}");
            continue;
        }
        assert!(rows.is_empty(), "{name}");
    }
}

#[test]
fn a_session_with_several_questions_is_counted_once() {
    let conn = migrated_connection();
    add_workspace(&conn, "ws-northwind");
    add_session(
        &conn,
        &Seed {
            workspace: "ws-northwind",
            session: "s-1",
            state_kind: "idle",
            branch: "ak/feat",
        },
    );
    add_session(
        &conn,
        &Seed {
            workspace: "ws-northwind",
            session: "s-2",
            state_kind: "idle",
            branch: "ak/feat",
        },
    );
    add_questions(&conn, "s-1", "open", 2);
    add_questions(&conn, "s-2", "open", 1);

    let rows = rows_of(&conn);

    assert_eq!(rows.len(), 1);
    assert_eq!(rows[0].workspace_id, "ws-northwind");
    assert_eq!(rows[0].count, 2);
    assert_eq!(rows[0].tone, "warning");
    assert_eq!(rows[0].reasons, vec!["open-question"]);
}

fn unsent_answers_of(
    answered_at: i64,
    claimed_at: Option<i64>,
    delivered_at: Option<i64>,
    last_finished_at: Option<i64>,
) -> usize {
    let conn = migrated_connection();
    add_workspace(&conn, "ws-northwind");
    add_session(
        &conn,
        &Seed {
            workspace: "ws-northwind",
            session: "s-1",
            state_kind: "idle",
            branch: "ak/feat",
        },
    );
    conn.execute(
        "INSERT INTO agents (id, session_id, ordinal, name, status, last_finished_at)
         VALUES ('agent-asker', 's-1', 0, 'Planner', 'completed', ?1)",
        rusqlite::params![last_finished_at],
    )
    .unwrap();
    conn.execute(
        "INSERT INTO open_questions (id, session_id, text, status, created_at, user_answer,
           answered_at, created_by_agent_id, answer_claimed_at, answer_delivered_at)
         VALUES ('q-saved', 's-1', 'Round it?', 'answered', 1, 'Yes', ?3, 'agent-asker', ?1, ?2)",
        rusqlite::params![claimed_at, delivered_at, answered_at],
    )
    .unwrap();
    rows_of(&conn).len()
}

const DAY_MS: i64 = 86_400_000;

fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_millis() as i64
}

#[test]
fn an_answer_that_never_reached_its_agent_still_waits() {
    assert_eq!(unsent_answers_of(now_ms() - 1_000, None, None, None), 1);
    assert_eq!(unsent_answers_of(10, Some(11), None, Some(5)), 1);
}

#[test]
fn an_old_answer_with_no_mark_waits_for_seven_days_only() {
    let now = now_ms();

    assert_eq!(unsent_answers_of(now - 6 * DAY_MS, None, None, None), 1);
    assert_eq!(unsent_answers_of(now - 8 * DAY_MS, None, None, None), 0);
    assert_eq!(
        unsent_answers_of(now - 8 * DAY_MS, Some(now - 8 * DAY_MS), None, None),
        1
    );
}

#[test]
fn an_answer_on_its_way_or_delivered_waits_no_more() {
    let now = now_ms();

    assert_eq!(unsent_answers_of(now - 10, Some(now), None, None), 0);
    assert_eq!(unsent_answers_of(now - 10, Some(now), Some(now), None), 0);
    assert_eq!(unsent_answers_of(now - 10, None, None, Some(now)), 0);
}

#[test]
fn each_workspace_gets_its_own_row_in_a_stable_order() {
    let conn = migrated_connection();
    add_workspace(&conn, "ws-northwind");
    add_workspace(&conn, "ws-harborline");
    add_workspace(&conn, "ws-quiet");
    add_session(
        &conn,
        &Seed {
            workspace: "ws-northwind",
            session: "s-1",
            state_kind: "idle",
            branch: "ak/feat",
        },
    );
    add_session(
        &conn,
        &Seed {
            workspace: "ws-harborline",
            session: "s-2",
            state_kind: "error",
            branch: "ak/feat",
        },
    );
    add_session(
        &conn,
        &Seed {
            workspace: "ws-quiet",
            session: "s-3",
            state_kind: "idle",
            branch: "ak/feat",
        },
    );
    add_questions(&conn, "s-1", "open", 1);

    let rows = rows_of(&conn);

    let ids: Vec<&str> = rows.iter().map(|row| row.workspace_id.as_str()).collect();
    assert_eq!(ids, vec!["ws-harborline", "ws-northwind"]);
    assert_eq!(rows[0].tone, "danger");
    assert_eq!(rows[1].tone, "warning");
}

#[test]
fn an_answered_question_a_settled_request_and_a_review_note_count_nothing() {
    let conn = migrated_connection();
    add_workspace(&conn, "ws-northwind");
    add_session(
        &conn,
        &Seed {
            workspace: "ws-northwind",
            session: "s-1",
            state_kind: "idle",
            branch: "ak/feat",
        },
    );
    add_questions(&conn, "s-1", "answered", 1);
    add_questions(&conn, "s-1", "dismissed", 1);
    add_request(&conn, "s-1", "merged", "{\"checks\":\"failure\"}");
    add_threads(
        &conn,
        "s-1",
        "diff_comment",
        "failed",
        "publication_failed:network",
        1,
    );

    assert!(rows_of(&conn).is_empty());
}

#[test]
fn a_detached_mount_and_an_unreadable_snapshot_do_not_fail_the_count() {
    let conn = migrated_connection();
    add_workspace(&conn, "ws-northwind");
    add_session(
        &conn,
        &Seed {
            workspace: "ws-northwind",
            session: "s-1",
            state_kind: "idle",
            branch: "ak/feat",
        },
    );
    add_request(&conn, "s-1", "open", "not json");
    conn.execute("UPDATE session_worktrees SET is_attached = 0", [])
        .unwrap();

    assert!(rows_of(&conn).is_empty());
}

#[test]
fn archived_deleted_and_disconnected_work_is_left_out() {
    let conn = migrated_connection();
    add_workspace(&conn, "ws-northwind");
    add_workspace(&conn, "ws-gone");
    for session in ["s-1", "s-2", "s-3"] {
        add_session(
            &conn,
            &Seed {
                workspace: "ws-northwind",
                session,
                state_kind: "idle",
                branch: "ak/feat",
            },
        );
        add_questions(&conn, session, "open", 1);
    }
    add_session(
        &conn,
        &Seed {
            workspace: "ws-gone",
            session: "s-4",
            state_kind: "idle",
            branch: "ak/feat",
        },
    );
    add_questions(&conn, "s-4", "open", 1);
    conn.execute("UPDATE sessions SET archived_at = 5 WHERE id = 's-1'", [])
        .unwrap();
    conn.execute("UPDATE sessions SET deleted_at = 5 WHERE id = 's-2'", [])
        .unwrap();
    conn.execute(
        "UPDATE workspaces SET deleted_at = 5 WHERE id = 'ws-gone'",
        [],
    )
    .unwrap();

    let rows = rows_of(&conn);

    assert_eq!(rows.len(), 1);
    assert_eq!(rows[0].workspace_id, "ws-northwind");
    assert_eq!(rows[0].count, 1);
}

#[test]
fn the_wire_shape_is_camel_case() {
    let row = WorkspaceAttentionRow {
        workspace_id: "ws-northwind".to_string(),
        count: 2,
        tone: "danger",
        reasons: vec!["ci-failed"],
    };

    assert_eq!(
        serde_json::to_string(&row).unwrap(),
        "{\"workspaceId\":\"ws-northwind\",\"count\":2,\"tone\":\"danger\",\"reasons\":[\"ci-failed\"]}"
    );
}

fn add_live_mount(conn: &Connection, session: &str, index: usize, mount: &Value) {
    let id = format!("mount-{session}-live-{index}");
    let is_attached = i64::from(flag(mount, "isAttached"));
    conn.execute(
        "INSERT INTO session_worktrees (id, session_id, branch, created_at, is_attached)
         VALUES (?1, ?2, 'ak/feat', 1, ?3)",
        rusqlite::params![id, session, is_attached],
    )
    .unwrap();
    if mount["request"].is_null() {
        return;
    }
    let request = &mount["request"];
    conn.execute(
        "INSERT INTO mount_pr_links (id, mount_id, provider, host, repo_slug, pr_number, head_branch, url, state, snapshot_json, last_observed_at, created_at, updated_at)
         VALUES (?1, ?2, 'github', 'github.com', 'harborline/ledger-core', ?3, 'ak/feat', 'https://example.test/pr', ?4, '{}', 1, 1, 1)",
        rusqlite::params![
            format!("link-{id}"),
            id,
            number(request, "prNumber"),
            text(request, "state")
        ],
    )
    .unwrap();
}

fn add_thread_on(conn: &Connection, session: &str, thread: &Value, state: &str) {
    conn.execute(
        "INSERT INTO resolve_threads (id, session_id, pr_number, thread_id, origin_kind, state, created_at, updated_at)
         VALUES ('t-live', ?1, ?2, 't-live', ?3, ?4, 1, 1)",
        rusqlite::params![
            session,
            thread["prNumber"].as_i64(),
            text(thread, "originKind"),
            state
        ],
    )
    .unwrap();
}

fn seed_live_case(conn: &Connection, case: &Value, state: &str) {
    add_workspace(conn, "ws-harborline");
    add_session(
        conn,
        &Seed {
            workspace: "ws-harborline",
            session: "s-1",
            state_kind: "idle",
            branch: "ak/feat",
        },
    );
    for (index, mount) in case["mounts"].as_array().unwrap().iter().enumerate() {
        add_live_mount(conn, "s-1", index, mount);
    }
    add_thread_on(conn, "s-1", &case["thread"], state);
}

#[test]
fn a_thread_counts_only_while_its_request_is_live_like_the_front_end_reads_it() {
    let fixture = parity();
    for case in fixture["liveThreads"].as_array().unwrap() {
        let conn = migrated_connection();
        seed_live_case(&conn, case, "needs_answer");
        let name = text(case, "name");

        let rows = rows_of(&conn);

        match flag(case, "isLive") {
            true => {
                assert_eq!(rows.len(), 1, "{name}");
                assert_eq!(rows[0].reasons, vec!["fix-needs-you"], "{name}");
            }
            false => assert!(rows.is_empty(), "{name}"),
        }
    }
}

#[test]
fn a_failed_push_counts_only_while_its_request_is_live() {
    let fixture = parity();
    for case in fixture["liveThreads"].as_array().unwrap() {
        let conn = migrated_connection();
        seed_live_case(&conn, case, "failed");
        conn.execute(
            "UPDATE resolve_threads SET state_reason = 'publication_failed:network'",
            [],
        )
        .unwrap();
        let name = text(case, "name");

        let rows = rows_of(&conn);

        let is_push_failure =
            flag(case, "isLive") && case["thread"]["originKind"] != "diff_comment";
        match is_push_failure {
            true => {
                assert_eq!(rows.len(), 1, "{name}");
                assert_eq!(rows[0].reasons, vec!["push-failed"], "{name}");
            }
            false => assert!(rows.is_empty(), "{name}"),
        }
    }
}

fn seed_stale_failed_session(conn: &Connection, thread_pr: Option<i64>) {
    add_workspace(conn, "ws-harborline");
    add_session(
        conn,
        &Seed {
            workspace: "ws-harborline",
            session: "s-1",
            state_kind: "error",
            branch: "ak/feat",
        },
    );
    add_link(conn, "mount-s-1", "merged", Some(2000), "{}");
    let removed = add_extra_mount(conn, "s-1", 1);
    conn.execute(
        "UPDATE session_worktrees SET is_attached = 0 WHERE id = ?1",
        [&removed],
    )
    .unwrap();
    conn.execute(
        "INSERT INTO mount_pr_links (id, mount_id, provider, host, repo_slug, pr_number, head_branch, url, state, snapshot_json, last_observed_at, created_at, updated_at)
         VALUES ('link-closed', ?1, 'github', 'github.com', 'harborline/ledger-core', 63, 'ak/other', 'https://example.test/63', 'closed', '{}', 1, 1, 1)",
        [&removed],
    )
    .unwrap();
    add_agent_at(conn, "s-1", "failed", "failed", Some(1000), None);
    for index in 0..3 {
        conn.execute(
            "INSERT INTO resolve_threads (id, session_id, pr_number, thread_id, origin_kind, state, created_at, updated_at)
             VALUES (?1, 's-1', ?2, ?1, 'review_comment', 'failed', 1, 1)",
            rusqlite::params![format!("t-stale-{index}"), thread_pr],
        )
        .unwrap();
    }
}

#[test]
fn failed_threads_of_a_closed_request_do_not_hold_a_settled_session() {
    let conn = migrated_connection();
    seed_stale_failed_session(&conn, Some(63));

    assert!(rows_of(&conn).is_empty());
}

#[test]
fn failed_threads_with_no_request_number_still_hold_the_session() {
    let conn = migrated_connection();
    seed_stale_failed_session(&conn, None);

    let rows = rows_of(&conn);

    assert_eq!(rows.len(), 1);
    assert_eq!(rows[0].reasons, vec!["agent-error"]);
}
