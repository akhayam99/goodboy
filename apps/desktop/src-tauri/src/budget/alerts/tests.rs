use rusqlite::{params, Connection};

use super::super::standing::SpendClock;
use super::standing_alerts_at;

fn day(day: u32) -> i64 {
    crate::util::ymd_to_epoch_ms(2026, 10, day)
}

fn clock() -> SpendClock {
    SpendClock::at(day(20), 0)
}

fn budget_db() -> Connection {
    let conn = crate::test_support::migrated_connection();
    conn.execute_batch(
        "PRAGMA foreign_keys = OFF;
         INSERT INTO workspaces (id, name, slug, created_at, updated_at)
         VALUES ('harborline', 'Harborline', 'harborline', 1, 1);
         INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at)
         VALUES ('s1', 'harborline', 'Fix the retry', 'idle', 1, 1);",
    )
    .unwrap();
    conn
}

fn spend(conn: &Connection, cost_usd: f64) {
    conn.execute(
        "INSERT INTO telemetry_records
           (id, run_id, session_id, provider, model, input_tokens, output_tokens,
            estimated_cost_usd, recorded_at)
         VALUES (lower(hex(randomblob(8))), 'r1', 's1', 'openai', 'm', 1, 1, ?1, ?2)",
        params![cost_usd, day(10)],
    )
    .unwrap();
}

fn alert(conn: &Connection, id: &str, kind: &str, created_ms: i64) {
    let is_session = kind.starts_with("session");
    conn.execute(
        "INSERT INTO budget_alerts
           (id, kind, provider, session_id, current_usd, cap_usd, created_at)
         VALUES (?1, ?2, ?3, ?4, 10.0, 10.0, ?5)",
        params![
            id,
            kind,
            (!is_session).then_some("openai"),
            is_session.then_some("s1"),
            created_ms
        ],
    )
    .unwrap();
}

fn session_cap(conn: &Connection, cap_usd: f64, on_exceed: &str) {
    super::super::write_session_budget(conn, "s1", cap_usd, Some(on_exceed.to_string())).unwrap();
}

fn provider_cap(conn: &Connection, cap_usd: f64) {
    conn.execute(
        "INSERT OR REPLACE INTO budget_rules
           (id, provider, period, cap_usd, alert_threshold_pct, created_at)
         VALUES ('b1', 'openai', 'monthly', ?1, 80, 1)",
        params![cap_usd],
    )
    .unwrap();
}

fn standing(conn: &Connection) -> Vec<String> {
    standing_alerts_at(conn, clock())
        .unwrap()
        .into_iter()
        .map(|alert| alert.id)
        .collect()
}

#[test]
fn a_session_alert_stands_until_the_limit_moves_past_the_spend() {
    let conn = budget_db();
    spend(&conn, 12.0);
    alert(&conn, "a1", "session-exceeded", day(10));
    session_cap(&conn, 10.0, "pause");

    let open = standing_alerts_at(&conn, clock()).unwrap();
    assert_eq!(open.len(), 1);
    assert_eq!((open[0].current_usd, open[0].cap_usd), (12.0, 10.0));
    assert!(!open[0].is_warn_only);

    session_cap(&conn, 10.0, "warn");
    assert!(standing_alerts_at(&conn, clock()).unwrap()[0].is_warn_only);

    session_cap(&conn, 50.0, "pause");
    assert!(standing(&conn).is_empty());
}

#[test]
fn a_session_past_its_limit_shows_one_alert_and_not_the_earlier_warning() {
    let conn = budget_db();
    session_cap(&conn, 10.0, "pause");
    alert(&conn, "near", "session-threshold", day(9));
    alert(&conn, "over", "session-exceeded", day(10));

    spend(&conn, 8.5);
    assert_eq!(standing(&conn), ["near"]);
    spend(&conn, 3.0);
    assert_eq!(standing(&conn), ["over"]);
}

#[test]
fn a_session_that_left_the_board_shows_no_alert() {
    for column in ["deleted_at", "archived_at"] {
        let conn = budget_db();
        spend(&conn, 12.0);
        session_cap(&conn, 10.0, "pause");
        alert(&conn, "a1", "session-exceeded", day(10));
        conn.execute_batch(&format!("UPDATE sessions SET {column} = 1"))
            .unwrap();
        assert!(standing(&conn).is_empty(), "{column}");
    }
}

#[test]
fn a_provider_alert_of_an_earlier_month_or_an_older_limit_does_not_stand() {
    let conn = budget_db();
    spend(&conn, 12.0);
    alert(&conn, "last-month", "provider-exceeded", day(1) - 1);
    alert(&conn, "this-month", "provider-exceeded", day(10));
    assert!(standing(&conn).is_empty());

    provider_cap(&conn, 10.0);
    assert_eq!(standing(&conn), ["this-month"]);

    provider_cap(&conn, 100.0);
    assert!(standing(&conn).is_empty());
}

#[test]
fn passing_a_raised_limit_is_told_again_and_shown_once() {
    let conn = budget_db();
    session_cap(&conn, 10.0, "pause");
    provider_cap(&conn, 10.0);
    spend(&conn, 12.0);
    let emit = || super::super::emit_alerts_at(&conn, "openai", "s1", clock()).unwrap();
    assert_eq!(emit().len(), 2);
    assert!(emit().is_empty());

    session_cap(&conn, 20.0, "pause");
    provider_cap(&conn, 20.0);
    spend(&conn, 12.0);

    let told = emit();
    assert_eq!(told.len(), 2);
    assert!(told.iter().all(|alert| alert.cap_usd == 20.0));
    assert_eq!(standing(&conn).len(), 2);
}
