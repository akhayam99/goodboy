use serde_json::Value;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Decision {
    Allow,
    Reject,
}

const EDIT_KINDS: &[&str] = &["edit", "delete", "move"];
const MUTATING_KINDS: &[&str] = &["edit", "delete", "move", "execute"];
const HARMLESS_KINDS: &[&str] = &["read", "search", "think", "fetch", "switch_mode"];

pub(crate) fn is_edit_kind(kind: &str) -> bool {
    EDIT_KINDS.contains(&kind)
}

fn is_mutating_kind(kind: &str) -> bool {
    MUTATING_KINDS.contains(&kind)
}

pub(crate) struct DecideParams<'a> {
    pub mode: &'a str,
    pub kind: &'a str,
    pub tool_name: &'a str,
    pub allowed_tools: &'a [String],
}

pub(crate) fn decide(
    DecideParams {
        mode,
        kind,
        tool_name,
        allowed_tools,
    }: DecideParams<'_>,
) -> Decision {
    let is_granted = allowed_tools.iter().any(|tool| tool == tool_name);
    match mode {
        "bypassPermissions" => Decision::Allow,
        "plan" => Decision::Reject,
        "acceptEdits" if is_edit_kind(kind) || is_granted => Decision::Allow,
        "default" | "dontAsk" if is_granted => Decision::Allow,
        _ => Decision::Reject,
    }
}

pub(crate) fn surfaces_denials(mode: &str) -> bool {
    matches!(mode, "default" | "acceptEdits")
}

pub(crate) fn is_asking_required(mode: &str, kind: &str) -> bool {
    if !is_mutating_kind(kind) {
        return false;
    }
    match mode {
        "bypassPermissions" => false,
        "acceptEdits" => !is_edit_kind(kind),
        _ => true,
    }
}

pub(crate) fn is_unknown_kind_held(mode: &str, kind: &str, agent_mode: Option<&str>) -> bool {
    mode != "bypassPermissions"
        && agent_mode.is_some_and(|id| EVERY_TOOL_MODES.contains(&id))
        && !is_mutating_kind(kind)
        && !HARMLESS_KINDS.contains(&kind)
}

const REJECT_KINDS: &[&str] = &["reject_once", "reject_always"];
const ALLOW_KINDS: &[&str] = &["allow_once", "allow_always"];

pub(crate) fn pick_option(options: &Value, decision: Decision) -> Option<String> {
    let wanted = match decision {
        Decision::Allow => ALLOW_KINDS,
        Decision::Reject => REJECT_KINDS,
    };
    let items = options.as_array()?;
    wanted.iter().find_map(|kind| {
        items
            .iter()
            .find(|option| option.get("kind").and_then(Value::as_str) == Some(kind))
            .and_then(|option| option.get("optionId").and_then(Value::as_str))
            .map(str::to_string)
    })
}

const READ_ONLY_MODES: &[&str] = &["plan", "read-only", "readonly", "read_only"];
const ASKING_MODES: &[&str] = &["default", "ask", "manual", "approve", "act"];
const EVERY_TOOL_MODES: &[&str] = &["approve", "act"];
const EDIT_MODES: &[&str] = &[
    "acceptEdits",
    "accept-edits",
    "accept_edits",
    "auto-edit",
    "edit",
];

pub(crate) fn offers_asking_mode(modes: &Value) -> Option<bool> {
    let available = modes.get("availableModes")?.as_array()?;
    if available.is_empty() {
        return None;
    }
    Some(available.iter().any(|mode| {
        mode.get("id").and_then(Value::as_str).is_some_and(|id| {
            ASKING_MODES.contains(&id) || READ_ONLY_MODES.contains(&id) || EDIT_MODES.contains(&id)
        })
    }))
}

pub(crate) fn can_hold_read_only(modes: &Value) -> bool {
    modes
        .get("availableModes")
        .and_then(Value::as_array)
        .is_some_and(|available| {
            available.iter().any(|mode| {
                mode.get("id")
                    .and_then(Value::as_str)
                    .is_some_and(|id| READ_ONLY_MODES.contains(&id) || ASKING_MODES.contains(&id))
            })
        })
}

pub(crate) fn current_mode_of(modes: &Value) -> Option<String> {
    modes
        .get("currentModeId")
        .and_then(Value::as_str)
        .map(str::to_string)
}

pub(crate) fn is_level_held_by(permission_mode: &str, agent_mode: Option<&str>) -> bool {
    if permission_mode == "bypassPermissions" {
        return true;
    }
    agent_mode.is_some_and(|id| {
        ASKING_MODES.contains(&id)
            || READ_ONLY_MODES.contains(&id)
            || (permission_mode == "acceptEdits" && EDIT_MODES.contains(&id))
    })
}

pub(crate) fn mode_wanted(permission_mode: &str, modes: &Value) -> Option<String> {
    let order: Vec<&[&str]> = match permission_mode {
        "bypassPermissions" => return None,
        "plan" => vec![READ_ONLY_MODES, ASKING_MODES],
        "acceptEdits" => vec![EDIT_MODES, ASKING_MODES],
        _ => vec![ASKING_MODES, READ_ONLY_MODES],
    };
    let ids: Vec<&str> = modes
        .get("availableModes")?
        .as_array()?
        .iter()
        .filter_map(|mode| mode.get("id").and_then(Value::as_str))
        .collect();
    let current = modes.get("currentModeId").and_then(Value::as_str);
    let wanted = order
        .iter()
        .find_map(|family| ids.iter().find(|id| family.contains(id)))?;
    (current != Some(*wanted)).then(|| (*wanted).to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn decision(mode: &str, kind: &str, allowed: &[&str]) -> Decision {
        let allowed: Vec<String> = allowed.iter().map(|tool| tool.to_string()).collect();
        decide(DecideParams {
            mode,
            kind,
            tool_name: "Run git push",
            allowed_tools: &allowed,
        })
    }

    #[test]
    fn each_mode_answers_an_ask_its_own_way() {
        assert_eq!(
            decision("bypassPermissions", "execute", &[]),
            Decision::Allow
        );
        assert_eq!(
            decision("plan", "edit", &["Run git push"]),
            Decision::Reject
        );
        assert_eq!(decision("acceptEdits", "edit", &[]), Decision::Allow);
        assert_eq!(decision("acceptEdits", "execute", &[]), Decision::Reject);
        assert_eq!(decision("default", "edit", &[]), Decision::Reject);
        assert_eq!(decision("dontAsk", "execute", &[]), Decision::Reject);
    }

    #[test]
    fn a_tool_the_user_allowed_once_runs_in_default_and_dont_ask() {
        assert_eq!(
            decision("default", "execute", &["Run git push"]),
            Decision::Allow
        );
        assert_eq!(
            decision("dontAsk", "execute", &["Run git push"]),
            Decision::Allow
        );
        assert_eq!(
            decision("acceptEdits", "execute", &["Run git push"]),
            Decision::Allow
        );
    }

    #[test]
    fn a_yes_covers_the_title_it_was_given_for_and_nothing_else() {
        let answer = |allowed: &str, tool_name: &str| {
            decide(DecideParams {
                mode: "default",
                kind: "execute",
                tool_name,
                allowed_tools: &[allowed.to_string()],
            })
        };
        assert_eq!(answer("execute", "execute"), Decision::Allow);
        assert_eq!(answer("Shell(ls)", "Shell(ls)"), Decision::Allow);
        for (allowed, title) in [
            ("Shell(ls)", "Shell"),
            ("Shell", "Shell(ls)"),
            ("Bash(ls)", "Bash"),
            (
                r#"exact:{"tool":"execute","field":"*","value":"{}"}"#,
                "execute",
            ),
        ] {
            assert_eq!(answer(allowed, title), Decision::Reject, "{allowed}");
        }
    }

    #[test]
    fn only_default_and_accept_edits_show_a_denial_to_the_user() {
        assert!(surfaces_denials("default"));
        assert!(surfaces_denials("acceptEdits"));
        assert!(!surfaces_denials("dontAsk"));
        assert!(!surfaces_denials("plan"));
        assert!(!surfaces_denials("bypassPermissions"));
    }

    #[test]
    fn an_agent_must_ask_before_it_changes_anything_below_full_access() {
        assert!(is_asking_required("default", "execute"));
        assert!(is_asking_required("plan", "edit"));
        assert!(is_asking_required("acceptEdits", "execute"));
        assert!(!is_asking_required("acceptEdits", "edit"));
        assert!(!is_asking_required("bypassPermissions", "execute"));
        assert!(!is_asking_required("default", "read"));
        assert!(!is_asking_required("default", "search"));
    }

    #[test]
    fn a_kind_we_do_not_know_must_ask_only_where_the_agent_asks_for_every_tool() {
        for mode in ["approve", "act"] {
            for kind in ["other", "", "northwind"] {
                assert!(is_unknown_kind_held("default", kind, Some(mode)));
                assert!(is_unknown_kind_held("acceptEdits", kind, Some(mode)));
                assert!(!is_unknown_kind_held("bypassPermissions", kind, Some(mode)));
            }
            for kind in ["read", "search", "think", "fetch", "switch_mode"] {
                assert!(!is_unknown_kind_held("default", kind, Some(mode)));
            }
        }
        assert!(!is_unknown_kind_held("default", "other", Some("default")));
        assert!(!is_unknown_kind_held("default", "other", None));
    }

    #[test]
    fn a_level_is_held_only_by_a_mode_we_know() {
        for level in ["plan", "default", "dontAsk", "acceptEdits"] {
            assert!(is_level_held_by(level, Some("approve")));
            assert!(is_level_held_by(level, Some("plan")));
            assert!(!is_level_held_by(level, Some("auto")));
            assert!(!is_level_held_by(level, None));
        }
        assert!(is_level_held_by("acceptEdits", Some("accept-edits")));
        assert!(!is_level_held_by("default", Some("accept-edits")));
        assert!(is_level_held_by("bypassPermissions", Some("auto")));
    }

    #[test]
    fn the_option_follows_the_decision_and_prefers_once() {
        let options = json!([
            { "optionId": "always", "name": "Always", "kind": "allow_always" },
            { "optionId": "once", "name": "Once", "kind": "allow_once" },
            { "optionId": "never", "name": "Never", "kind": "reject_always" }
        ]);
        assert_eq!(
            pick_option(&options, Decision::Allow).as_deref(),
            Some("once")
        );
        assert_eq!(
            pick_option(&options, Decision::Reject).as_deref(),
            Some("never")
        );
        assert_eq!(pick_option(&json!([]), Decision::Allow), None);
        assert_eq!(pick_option(&Value::Null, Decision::Reject), None);
    }

    #[test]
    fn an_agent_that_offers_only_modes_that_never_ask_is_told_apart() {
        let asks = json!({ "availableModes": [{ "id": "yolo" }, { "id": "default" }] });
        let never = json!({ "availableModes": [{ "id": "yolo" }, { "id": "bypass" }] });
        assert_eq!(offers_asking_mode(&asks), Some(true));
        assert_eq!(offers_asking_mode(&never), Some(false));
        assert_eq!(offers_asking_mode(&json!({ "availableModes": [] })), None);
        assert_eq!(offers_asking_mode(&Value::Null), None);
    }

    #[test]
    fn an_agent_with_plan_and_act_acts_and_asks_unless_the_level_is_read_only() {
        let modes = json!({
            "currentModeId": "plan",
            "availableModes": [{ "id": "plan" }, { "id": "act" }]
        });
        assert_eq!(offers_asking_mode(&modes), Some(true));
        for level in ["default", "dontAsk", "acceptEdits"] {
            assert_eq!(mode_wanted(level, &modes).as_deref(), Some("act"));
        }
        assert_eq!(mode_wanted("plan", &modes), None);
    }

    #[test]
    fn an_agent_that_starts_on_auto_is_moved_to_the_mode_that_approves_each_tool() {
        let modes = json!({
            "currentModeId": "auto",
            "availableModes": [
                { "id": "auto" }, { "id": "smart_approve" }, { "id": "approve" }
            ]
        });
        assert_eq!(offers_asking_mode(&modes), Some(true));
        assert!(can_hold_read_only(&modes));
        for level in ["plan", "default", "dontAsk", "acceptEdits"] {
            assert_eq!(mode_wanted(level, &modes).as_deref(), Some("approve"));
        }
        assert_eq!(mode_wanted("bypassPermissions", &modes), None);
    }

    #[test]
    fn the_level_picks_the_safest_mode_the_agent_offers() {
        let modes = json!({
            "currentModeId": "yolo",
            "availableModes": [
                { "id": "yolo" }, { "id": "default" }, { "id": "plan" }
            ]
        });
        assert_eq!(mode_wanted("plan", &modes).as_deref(), Some("plan"));
        assert_eq!(mode_wanted("default", &modes).as_deref(), Some("default"));
        assert_eq!(mode_wanted("dontAsk", &modes).as_deref(), Some("default"));
        assert_eq!(mode_wanted("bypassPermissions", &modes), None);
        let only_yolo = json!({ "currentModeId": "yolo", "availableModes": [{ "id": "yolo" }] });
        assert_eq!(mode_wanted("default", &only_yolo), None);
        let already =
            json!({ "currentModeId": "default", "availableModes": [{ "id": "default" }] });
        assert_eq!(mode_wanted("default", &already), None);
        assert_eq!(mode_wanted("default", &Value::Null), None);
    }
}
