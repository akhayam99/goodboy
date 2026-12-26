use super::joined;
use crate::config_export::apply::apply_bundle;
use crate::config_export::bundle::ConfigBundle;
use crate::config_export::fixtures::export_conn;
use crate::config_export::preview::{build_import_preview, ImportPreview, PreviewRequest};
use rusqlite::Connection;
use serde_json::{json, Value};
use std::collections::HashMap;

const AT: &str = "2026-01-01T00:00:00Z";

type Texts<'a> = (Option<&'a str>, Option<&'a str>);

fn rules_of(guidance: Option<&str>) -> Option<Value> {
    guidance.map(|text| json!({"spendLimitUsd": 25, "standingGuidance": text}))
}

fn workspace((guidance, working_rules): Texts<'_>) -> Connection {
    let conn = export_conn();
    conn.execute(
        "INSERT INTO workspaces (id, name, slug, created_at, updated_at, workflow_rules)
         VALUES ('northwind', 'Northwind', 'northwind', 1, 1, ?1)",
        [rules_of(guidance).map(|rules| rules.to_string())],
    )
    .unwrap();
    conn.execute(
        "INSERT INTO workspace_profiles (workspace_id, working_rules, updated_at)
         VALUES ('northwind', ?1, 1)",
        [working_rules],
    )
    .unwrap();
    conn
}

fn backup((guidance, working_rules): Texts<'_>) -> ConfigBundle {
    serde_json::from_value(json!({
        "schemaVersion": 3, "exportedAt": AT,
        "workspaces": [{
            "id": "northwind", "name": "Northwind", "projects": [], "createdAt": AT, "updatedAt": AT,
            "overrides": {"defaultProviderId": null, "defaultBranchPrefix": null,
                "workflowRules": rules_of(guidance)},
            "profile": {"workingRules": working_rules}
        }],
        "skills": [], "phaseTemplates": [], "permissionRules": [], "budgetRules": []
    }))
    .expect("a backup")
}

fn targets() -> HashMap<String, Option<String>> {
    HashMap::from([("northwind".to_string(), Some("northwind".to_string()))])
}

fn preview(conn: &Connection, bundle: ConfigBundle) -> ImportPreview {
    build_import_preview(
        conn,
        bundle,
        PreviewRequest {
            sha256: "sha",
            project_parent: None,
            workspace_targets: &targets(),
        },
    )
    .unwrap()
}

type Landed = (Option<String>, Option<String>, bool);

fn import(here: Texts<'_>, incoming: Texts<'_>) -> Landed {
    let conn = workspace(here);
    let is_named = preview(&conn, backup(incoming)).workspace_matches[0].has_replaced_rules;
    let result = apply_bundle(&conn, backup(incoming), &targets(), &HashMap::new(), false).unwrap();
    assert!(result.ok);
    let (guidance, working_rules) = conn
        .query_row(
            "SELECT json_extract(w.workflow_rules, '$.standingGuidance'), p.working_rules
             FROM workspaces w JOIN workspace_profiles p ON p.workspace_id = w.id",
            [],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .unwrap();
    (guidance, working_rules, is_named)
}

fn text(value: &str) -> Option<String> {
    Some(value.to_string())
}

#[test]
fn a_new_backup_replaces_both_old_texts_and_says_so() {
    let landed = import(
        (Some("Use npm."), Some("Never open a pull request")),
        (Some("Use pnpm."), None),
    );
    assert_eq!(landed, (text("Use pnpm."), None, true));
}

#[test]
fn an_old_backup_is_read_as_its_joined_text() {
    let landed = import(
        (Some("Use npm."), None),
        (Some("Use pnpm."), Some("Ask first.")),
    );
    assert_eq!(landed, (text("Use pnpm.\n\nAsk first."), None, true));
}

#[test]
fn an_old_backup_never_adds_its_rule_without_a_word() {
    let landed = import(
        (Some("Use pnpm."), None),
        (None, Some("Never open a pull request")),
    );
    assert_eq!(landed, (text("Never open a pull request"), None, true));
}

#[test]
fn a_backup_without_a_text_keeps_both_of_the_ones_here() {
    let here = (Some("Use pnpm."), Some("Ask first."));
    let kept = (text("Use pnpm."), text("Ask first."), false);
    assert_eq!(import(here, (Some(""), None)), kept);
    assert_eq!(import(here, (None, None)), kept);
}

#[test]
fn a_workspace_with_no_run_defaults_keeps_having_none() {
    let landed = import((None, Some("Use npm.")), (None, Some("Use pnpm.")));
    assert_eq!(landed, (None, text("Use pnpm."), true));
}

#[test]
fn the_same_text_in_another_box_is_not_a_change() {
    let landed = import((None, Some("Use pnpm.")), (Some("Use pnpm."), None));
    assert_eq!(landed, (text("Use pnpm."), None, false));
}

#[test]
fn only_a_different_text_is_named_as_one() {
    let conn = workspace((Some("Use npm."), None));
    let shown = preview(&conn, backup((Some("Use pnpm."), None)));
    assert!(shown.workspace_matches[0].has_replaced_rules);
    assert!(!shown.workspace_matches[0].has_replaced_settings);
}

#[test]
fn joining_never_loses_a_rule() {
    let fridays = "Ask before touching migrations only on Fridays.";
    let ask = "Ask before touching migrations";
    assert_eq!(joined(fridays, ask), format!("{fridays}\n\n{ask}"));
    let ledger = "For ledger-core:\nRun tests";
    let relay = "For notify-relay:\nRun tests";
    assert_eq!(joined(ledger, relay), format!("{ledger}\n\n{relay}"));
    assert_eq!(
        joined(ledger, "Run tests"),
        format!("{ledger}\n\nRun tests")
    );
}

#[test]
fn joining_keeps_the_longer_text_when_it_holds_the_other_whole() {
    let long = "Use pnpm.\n\nAsk first.\nKeep it small.";
    assert_eq!(joined(long, "Use pnpm. "), long);
    assert_eq!(joined("Use pnpm.", long), long);
    assert_eq!(joined("Use pnpm.", "Use pnpm."), "Use pnpm.");
    assert_eq!(joined("", "Use pnpm."), "Use pnpm.");
}

#[test]
fn a_backup_without_a_profile_still_replaces_both_old_texts() {
    let conn = workspace((Some("Use npm."), Some("Never open a pull request")));
    let mut bundle = backup((Some("Use pnpm."), None));
    bundle.workspaces[0].profile = None;
    apply_bundle(&conn, bundle, &targets(), &HashMap::new(), false).unwrap();
    let left: (Option<String>, i64) = conn
        .query_row(
            "SELECT p.working_rules, json_extract(w.workflow_rules, '$.spendLimitUsd')
             FROM workspaces w JOIN workspace_profiles p ON p.workspace_id = w.id",
            [],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .unwrap();
    assert_eq!(left, (None, 25));
}
