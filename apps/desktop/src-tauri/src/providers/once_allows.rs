use serde::Deserialize;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::io::Read;
use std::path::{Path, PathBuf};

use super::claude_version::is_at_least;
use super::one_shell::ClaudeHost;
use super::role_tools::shell_quoted;
use crate::util::native_path::{text_inside, text_key};

const EXACT_PREFIX: &str = "exact:";
const HOOK_SUBCOMMAND: &str = "allow-once-hook";
pub(crate) const USED_DIR: &str = "goodboy-once";
const HOOK_TIMEOUT_SECS: u32 = 10;
const HOOK_INPUT_LIMIT: u64 = 32 * 1024 * 1024;
const HOOK_ARGS_MIN_VERSION: &str = "2.1.139";
const HOOK_FAILURE_MIN_VERSION: &str = "2.1.295";
const ALLOW_REASON: &str = "You allowed this exact call in Goodboy.";

const COMMAND_FIELD: &str = "command";
const FIELDS: &[(&str, &str)] = &[
    ("Bash", COMMAND_FIELD),
    ("PowerShell", COMMAND_FIELD),
    ("Read", "file_path"),
    ("Edit", "file_path"),
    ("Write", "file_path"),
    ("MultiEdit", "file_path"),
    ("NotebookEdit", "notebook_path"),
    ("Grep", "path"),
    ("Glob", "path"),
];
const WHOLE_INPUT: &str = "*";
const PATH_FIELDS: &[&str] = &["file_path", "notebook_path"];
const READ_TOOLS: &[&str] = &["Read", "Grep", "Glob"];
const RULE_SYNTAX: &[char] = &['*', '?', '(', ')', '[', ']', ',', '\\', '\n', '\r'];
const LIST_SYNTAX: &[char] = &['(', ')', ',', '\n', '\r'];

#[derive(Debug, Deserialize, PartialEq, Eq)]
struct ExactGrant {
    tool: String,
    field: String,
    value: String,
}

#[derive(Debug, Default, PartialEq, Eq)]
pub(crate) struct OnceAllows {
    pub rules: Vec<String>,
    exact: Vec<ExactGrant>,
}

pub(crate) struct UsedFolder(PathBuf);

impl UsedFolder {
    pub(crate) fn for_run(temp: &Path, run_id: &str) -> Option<Self> {
        let is_plain = !run_id.is_empty()
            && run_id
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
        if !is_plain {
            return None;
        }
        let folder = used_folder_in(temp, run_id);
        std::fs::create_dir_all(temp.join(USED_DIR)).ok()?;
        std::fs::create_dir(&folder).ok()?;
        Some(Self(folder))
    }
}

impl Drop for UsedFolder {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

pub(crate) fn used_folder_in(temp: &Path, run_id: &str) -> PathBuf {
    temp.join(USED_DIR).join(run_id)
}

fn is_first_use(used: &Path, digest: &str) -> bool {
    std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(used.join(digest))
        .is_ok()
}

fn inner_of(rule: &str) -> Option<&str> {
    rule.split_once('(')
        .and_then(|(_, rest)| rest.strip_suffix(')'))
}

pub(crate) fn is_one_rule(rule: &str) -> bool {
    match rule.contains('(') {
        true => inner_of(rule).is_some_and(|inner| !inner.contains(LIST_SYNTAX)),
        false => !rule.contains(LIST_SYNTAX),
    }
}

fn is_plain_act(rule: &str) -> bool {
    let Some(inner) = inner_of(rule) else {
        return !rule.contains(RULE_SYNTAX);
    };
    let scope = match rule.starts_with("Read(") {
        true => inner.strip_suffix("/**").unwrap_or(inner),
        false => inner,
    };
    !scope.contains(RULE_SYNTAX)
}

fn is_plain_name(tool: &str) -> bool {
    !tool.is_empty()
        && tool
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
}

fn is_edit_tool(tool: &str) -> bool {
    FIELDS
        .iter()
        .any(|(name, field)| *name == tool && PATH_FIELDS.contains(field) && tool != "Read")
}

fn canonical_of(value: &Value) -> Value {
    match value {
        Value::Array(items) => Value::Array(items.iter().map(canonical_of).collect()),
        Value::Object(map) => {
            let mut keys: Vec<&String> = map.keys().collect();
            keys.sort_unstable();
            Value::Array(
                keys.into_iter()
                    .map(|key| json!([key, canonical_of(&map[key])]))
                    .collect(),
            )
        }
        other => other.clone(),
    }
}

fn whole_text_of(tool: &str, input: &Value, is_windows: bool) -> String {
    let mut input = input.clone();
    if let Some(map) = input.as_object_mut().filter(|_| is_edit_tool(tool)) {
        if map.get("replace_all") == Some(&Value::Bool(false)) {
            map.remove("replace_all");
        }
        for field in PATH_FIELDS {
            if let Some(Value::String(path)) = map.get_mut(*field) {
                *path = text_key(path, is_windows);
            }
        }
    }
    format!("{WHOLE_INPUT}{}", canonical_of(&input))
}

fn whole_of(grant: ExactGrant, is_windows: bool) -> Option<ExactGrant> {
    let input: Value = serde_json::from_str(&grant.value).ok()?;
    is_plain_name(&grant.tool).then(|| ExactGrant {
        value: whole_text_of(&grant.tool, &input, is_windows),
        ..grant
    })
}

fn exact_of(allow: &str, is_windows: bool) -> Option<ExactGrant> {
    let grant: ExactGrant = serde_json::from_str(allow.strip_prefix(EXACT_PREFIX)?).ok()?;
    if grant.field == WHOLE_INPUT {
        return whole_of(grant, is_windows);
    }
    if !FIELDS.contains(&(grant.tool.as_str(), grant.field.as_str())) {
        return None;
    }
    if grant.field == COMMAND_FIELD {
        return Some(grant);
    }
    Some(ExactGrant {
        value: text_key(&grant.value, is_windows),
        ..grant
    })
}

fn plain_command_of(rule: &str) -> Option<ExactGrant> {
    let command = rule.strip_prefix("Bash(")?.strip_suffix(')')?;
    Some(ExactGrant {
        tool: "Bash".to_string(),
        field: COMMAND_FIELD.to_string(),
        value: command.to_string(),
    })
}

pub(crate) fn once_allows_of(allows: &[String], is_windows: bool) -> OnceAllows {
    let mut out = OnceAllows::default();
    for allow in allows {
        if allow.starts_with(EXACT_PREFIX) {
            out.exact.extend(exact_of(allow, is_windows));
            continue;
        }
        if is_plain_act(allow) {
            out.exact.extend(plain_command_of(allow));
            out.rules.push(allow.clone());
        }
    }
    out
}

enum HookForm {
    Shell,
    Program { is_failure_blocking: bool },
}

fn hook_form_of(host: &ClaudeHost) -> HookForm {
    let has = |minimum: &str| {
        host.version
            .as_deref()
            .is_some_and(|version| is_at_least(version, minimum))
    };
    if !host.is_windows || !has(HOOK_ARGS_MIN_VERSION) {
        return HookForm::Shell;
    }
    HookForm::Program {
        is_failure_blocking: has(HOOK_FAILURE_MIN_VERSION),
    }
}

fn hook_of(form: HookForm, exe: &str, used: &str, digests: &[String]) -> Value {
    let HookForm::Program {
        is_failure_blocking,
    } = form
    else {
        let command = format!(
            "{} {HOOK_SUBCOMMAND} {} {}",
            shell_quoted(exe),
            shell_quoted(used),
            digests.join(" ")
        );
        return json!({ "type": "command", "command": command, "timeout": HOOK_TIMEOUT_SECS });
    };
    let args: Vec<&str> = [HOOK_SUBCOMMAND, used]
        .into_iter()
        .chain(digests.iter().map(String::as_str))
        .collect();
    let mut hook = json!({
        "type": "command",
        "command": exe,
        "args": args,
        "timeout": HOOK_TIMEOUT_SECS,
    });
    if is_failure_blocking {
        hook["onFailure"] = json!("block");
    }
    hook
}

impl OnceAllows {
    pub(crate) fn keep_reads(&mut self) {
        self.exact
            .retain(|grant| READ_TOOLS.contains(&grant.tool.as_str()));
    }

    pub(crate) fn turn_wide_tools(&self) -> Vec<String> {
        self.exact
            .iter()
            .filter(|grant| {
                grant.field == WHOLE_INPUT && !FIELDS.iter().any(|(name, _)| *name == grant.tool)
            })
            .map(|grant| grant.tool.clone())
            .collect()
    }

    pub(crate) fn turn_wide_rules(&self) -> Vec<&String> {
        self.rules
            .iter()
            .filter(|rule| plain_command_of(rule).is_none())
            .collect()
    }

    pub(crate) fn hook_settings(
        &self,
        exe: Option<&str>,
        used: &Path,
        host: &ClaudeHost,
    ) -> Option<String> {
        let exe = exe.filter(|_| !self.exact.is_empty())?;
        let used = used.to_str()?;
        let mut tools: Vec<&str> = self.exact.iter().map(|grant| grant.tool.as_str()).collect();
        tools.sort_unstable();
        tools.dedup();
        let digests: Vec<String> = self
            .exact
            .iter()
            .map(|grant| digest_of(&grant.tool, &grant.value))
            .collect();
        let settings = json!({
            "hooks": {
                "PreToolUse": [{
                    "matcher": tools.join("|"),
                    "hooks": [hook_of(hook_form_of(host), exe, used, &digests)],
                }],
            },
        });
        Some(settings.to_string())
    }
}

fn digest_of(tool: &str, value: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(tool.as_bytes());
    hasher.update([0]);
    hasher.update(value.as_bytes());
    format!("{:x}", hasher.finalize())
}

fn whole_texts_of(call: &Value, tool: &str, is_windows: bool) -> Vec<String> {
    let Some(input) = call.get("tool_input") else {
        return Vec::new();
    };
    let mut texts = vec![whole_text_of(tool, input, is_windows)];
    let cwd = call.get("cwd").and_then(Value::as_str);
    for field in PATH_FIELDS.iter().filter(|_| is_edit_tool(tool)) {
        let relative = cwd
            .zip(input.get(*field).and_then(Value::as_str))
            .and_then(|(cwd, path)| text_inside(path, cwd, is_windows));
        if let Some(relative) = relative {
            let mut moved = input.clone();
            moved[*field] = json!(relative);
            texts.push(whole_text_of(tool, &moved, is_windows));
        }
    }
    texts
}

fn field_texts_of(call: &Value, tool: &str, is_windows: bool) -> Option<Vec<String>> {
    let field = FIELDS.iter().find(|(name, _)| *name == tool)?.1;
    let value = call.get("tool_input")?.get(field)?.as_str()?;
    if field == COMMAND_FIELD {
        return Some(vec![value.to_string()]);
    }
    let relative = call
        .get("cwd")
        .and_then(Value::as_str)
        .and_then(|cwd| text_inside(value, cwd, is_windows));
    Some(
        std::iter::once(text_key(value, is_windows))
            .chain(relative)
            .collect(),
    )
}

fn hook_answer(input: &str, used: &Path, digests: &[String], is_windows: bool) -> Option<String> {
    let call: Value = serde_json::from_str(input).ok()?;
    let tool = call.get("tool_name")?.as_str()?;
    let is_read = READ_TOOLS.contains(&tool);
    let is_granted = whole_texts_of(&call, tool, is_windows)
        .into_iter()
        .chain(field_texts_of(&call, tool, is_windows).unwrap_or_default())
        .map(|text| digest_of(tool, &text))
        .filter(|digest| digests.contains(digest))
        .any(|digest| is_read || is_first_use(used, &digest));
    is_granted.then(|| {
        json!({
            "hookSpecificOutput": {
                "hookEventName": "PreToolUse",
                "permissionDecision": "allow",
                "permissionDecisionReason": ALLOW_REASON,
            },
        })
        .to_string()
    })
}

pub(crate) fn dispatch() -> Option<i32> {
    let mut tokens = std::env::args().skip(1);
    if tokens.next().as_deref() != Some(HOOK_SUBCOMMAND) {
        return None;
    }
    let used = PathBuf::from(tokens.next().unwrap_or_default());
    let digests: Vec<String> = tokens.collect();
    let mut input = String::new();
    let read = std::io::stdin()
        .lock()
        .take(HOOK_INPUT_LIMIT)
        .read_to_string(&mut input);
    let answer = read
        .ok()
        .and_then(|_| hook_answer(&input, &used, &digests, cfg!(windows)));
    if let Some(answer) = answer {
        println!("{answer}");
    }
    Some(0)
}

#[cfg(test)]
mod tests {
    use super::*;

    const MAC: ClaudeHost = ClaudeHost {
        is_windows: false,
        version: None,
    };

    fn strings(parts: &[&str]) -> Vec<String> {
        parts.iter().map(|part| part.to_string()).collect()
    }

    fn exact(tool: &str, field: &str, value: &str) -> String {
        format!(
            "{EXACT_PREFIX}{}",
            json!({ "tool": tool, "field": field, "value": value })
        )
    }

    fn call(tool: &str, input: Value) -> String {
        json!({ "cwd": "/work/ledger-core", "tool_name": tool, "tool_input": input }).to_string()
    }

    fn digests_in(settings: &str) -> Vec<String> {
        let parsed: Value = serde_json::from_str(settings).expect("settings are json");
        parsed["hooks"]["PreToolUse"][0]["hooks"][0]["command"]
            .as_str()
            .expect("a command")
            .rsplit_once(HOOK_SUBCOMMAND)
            .expect("the subcommand")
            .1
            .split_whitespace()
            .skip(1)
            .map(str::to_string)
            .collect()
    }

    fn used_folder() -> UsedFolder {
        UsedFolder::for_run(&std::env::temp_dir(), &crate::util::uuid_v4()).expect("a folder")
    }

    fn hook_answer(input: &str, digests: &[String]) -> Option<String> {
        super::hook_answer(input, &used_folder().0, digests, false)
    }

    #[test]
    fn an_act_with_rule_syntax_never_becomes_a_rule() {
        for act in [
            "Bash(rm -rf build/*)",
            "Bash(echo a),Bash(*)",
            "Bash(grep \"a(b\")",
            "Bash(ls a?.ts)",
            "Bash(ls [id])",
            "Bash(echo a\\ b)",
            "Bash(ls\nrm x)",
            "Edit(/repo/**)",
            "Read(//repo/*)",
            "Bash(ls",
            "Read,Bash",
        ] {
            assert_eq!(
                once_allows_of(&strings(&[act]), false),
                OnceAllows::default(),
                "{act}"
            );
        }
        let plain = strings(&[
            "Bash(pnpm test --filter ledger-core)",
            "Read(//notify-relay/README.md)",
            "Read(//ledger-core/apps/billing/**)",
            "Read",
        ]);
        assert_eq!(once_allows_of(&plain, false).rules, plain);
    }

    #[test]
    fn a_plain_command_is_also_compared_whole_so_a_chain_is_allowed() {
        let chain = "pnpm build && pnpm test | tail -5; git status";
        let allows = once_allows_of(&strings(&[&format!("Bash({chain})")]), false);
        assert_eq!(allows.rules.len(), 1);
        let digests = digests_in(
            &allows
                .hook_settings(Some("/opt/goodboy"), Path::new("/tmp/used"), &MAC)
                .expect("settings"),
        );
        let answer = |command: &str| {
            hook_answer(&call("Bash", json!({ "command": command })), &digests).is_some()
        };
        assert!(answer(chain));
        assert!(!answer("pnpm build && pnpm test"));
        assert!(!answer(&format!("{chain} && rm x")));
    }

    #[test]
    fn a_rule_that_would_split_the_list_is_told_apart_from_one_rule() {
        for rule in [
            "Bash(x),Bash( *)",
            "Bash(a, b *)",
            "Bash(foo( *)",
            "Read,Bash",
        ] {
            assert!(!is_one_rule(rule), "{rule}");
        }
        for rule in [
            "Bash",
            "Bash(git push *)",
            "Bash(*--no-verify*)",
            "Read(//repo/**)",
            "mcp__figma__whoami",
        ] {
            assert!(is_one_rule(rule), "{rule}");
        }
    }

    #[test]
    fn the_hook_allows_the_shown_call_and_no_other() {
        let shown = "rm -rf build/*";
        let allows = once_allows_of(&[exact("Bash", "command", shown)], false);
        let settings = allows
            .hook_settings(
                Some("/Apps/Good boy.app/goodboy"),
                Path::new("/tmp/used"),
                &MAC,
            )
            .expect("settings");
        assert!(!settings.contains("rm -rf"));
        assert!(settings.contains("'/Apps/Good boy.app/goodboy' allow-once-hook '/tmp/used' "));
        let digests = digests_in(&settings);
        let answer = hook_answer(&call("Bash", json!({ "command": shown })), &digests)
            .expect("the shown command is allowed");
        let parsed: Value = serde_json::from_str(&answer).expect("json");
        assert_eq!(
            parsed["hookSpecificOutput"]["permissionDecision"],
            json!("allow")
        );
        for other in [
            "rm -rf build/* ~",
            "rm -rf build/x",
            "rm -rf build/*\nls",
            "",
        ] {
            assert_eq!(
                hook_answer(&call("Bash", json!({ "command": other })), &digests),
                None,
                "{other}"
            );
        }
        assert_eq!(
            hook_answer(&call("Read", json!({ "file_path": shown })), &digests),
            None
        );
        assert_eq!(hook_answer("not json", &digests), None);
    }

    #[test]
    fn a_call_named_with_its_whole_input_is_allowed_and_no_other() {
        let tool = "mcp__payments__refund";
        let shown = r#"{"order":"a-1","amount":10}"#;
        let allows = once_allows_of(&[exact(tool, "*", shown)], false);
        assert!(allows.rules.is_empty());
        assert_eq!(allows.turn_wide_tools(), strings(&[tool]));
        let digests = digests_in(
            &allows
                .hook_settings(Some("/opt/goodboy"), Path::new("/tmp/used"), &MAC)
                .expect("settings"),
        );
        let answer = |tool: &str, input: Value| hook_answer(&call(tool, input), &digests).is_some();
        assert!(answer(tool, json!({ "amount": 10, "order": "a-1" })));
        assert!(!answer(tool, json!({ "amount": 90_000, "order": "a-1" })));
        assert!(!answer(tool, json!({ "amount": 10 })));
        assert!(!answer(
            tool,
            json!({ "amount": 10, "order": "a-1", "note": "x" })
        ));
        assert!(!answer(
            "mcp__payments__charge",
            json!({ "amount": 10, "order": "a-1" })
        ));
        assert_eq!(
            once_allows_of(&[exact("Web|Bash", "*", shown)], false),
            OnceAllows::default()
        );
    }

    #[test]
    fn an_edit_is_allowed_with_the_change_that_was_shown_and_no_other() {
        let shown =
            json!({ "file_path": "src/a.ts", "old_string": "1", "new_string": "2" }).to_string();
        let allows = once_allows_of(&[exact("Edit", "*", &shown)], false);
        assert!(allows.turn_wide_tools().is_empty());
        let digests = digests_in(
            &allows
                .hook_settings(Some("/opt/goodboy"), Path::new("/tmp/used"), &MAC)
                .expect("settings"),
        );
        let edit = |path: &str, new: &str, all: bool| {
            let input = json!({
                "file_path": path, "old_string": "1", "new_string": new, "replace_all": all,
            });
            hook_answer(&call("Edit", input), &digests).is_some()
        };
        assert!(edit("src/a.ts", "2", false));
        assert!(edit("/work/ledger-core/src/a.ts", "2", false));
        assert!(!edit("src/a.ts", "3", false));
        assert!(!edit("src/a.ts", "2", true));
        assert!(!edit("src/b.ts", "2", false));
    }

    #[test]
    fn the_hook_reads_a_relative_path_against_the_folder_of_the_call() {
        let allows = once_allows_of(&[exact("Edit", "file_path", "app/(auth)/page.tsx")], false);
        let digests = digests_in(
            &allows
                .hook_settings(Some("/opt/goodboy"), Path::new("/tmp/used"), &MAC)
                .expect("settings"),
        );
        let edit = |path: &str| hook_answer(&call("Edit", json!({ "file_path": path })), &digests);
        assert!(edit("/work/ledger-core/app/(auth)/page.tsx").is_some());
        assert!(edit("app/(auth)/page.tsx").is_some());
        assert!(edit("/work/ledger-core-2/app/(auth)/page.tsx").is_none());
        assert!(edit("/work/notify-relay/app/(auth)/page.tsx").is_none());
    }

    #[test]
    fn a_grant_for_an_unknown_tool_or_field_is_dropped() {
        for allow in [
            exact("Bash", "description", "ls"),
            exact("Bash|.*", "command", "ls"),
            "exact:{}".to_string(),
            "exact:Bash(*)".to_string(),
        ] {
            let allows = once_allows_of(&[allow], false);
            assert_eq!(allows, OnceAllows::default());
            assert_eq!(
                allows.hook_settings(Some("/opt/goodboy"), Path::new("/tmp/used"), &MAC),
                None
            );
        }
    }

    #[test]
    fn a_reading_role_keeps_only_exact_reads() {
        let mut allows = once_allows_of(
            &[
                exact("Bash", "command", "rm build/*"),
                exact("Read", "file_path", "/work/[id]/page.tsx"),
            ],
            false,
        );
        allows.keep_reads();
        let settings = allows
            .hook_settings(Some("/opt/goodboy"), Path::new("/tmp/used"), &MAC)
            .expect("settings");
        let parsed: Value = serde_json::from_str(&settings).expect("json");
        assert_eq!(parsed["hooks"]["PreToolUse"][0]["matcher"], json!("Read"));
        assert_eq!(digests_in(&settings).len(), 1);
    }

    #[test]
    fn a_yes_is_used_up_by_the_first_call_even_when_two_come_at_once() {
        let command = "echo refund >> ledger.txt";
        let allows = once_allows_of(&strings(&[&format!("Bash({command})")]), false);
        assert!(allows.turn_wide_rules().is_empty());
        let settings = allows
            .hook_settings(Some("/opt/goodboy"), Path::new("/tmp/used"), &MAC)
            .expect("settings");
        let digests = digests_in(&settings);
        let input = call("Bash", json!({ "command": command }));
        let used = used_folder();
        let gate = std::sync::Barrier::new(8);
        let allowed = std::thread::scope(|scope| {
            let calls: Vec<_> = (0..8)
                .map(|_| {
                    scope.spawn(|| {
                        gate.wait();
                        super::hook_answer(&input, &used.0, &digests, false).is_some()
                    })
                })
                .collect();
            calls
                .into_iter()
                .filter_map(|call| call.join().ok())
                .filter(|is_allowed| *is_allowed)
                .count()
        });
        assert_eq!(allowed, 1);
        assert_eq!(super::hook_answer(&input, &used.0, &digests, false), None);
    }

    #[test]
    fn a_yes_that_cannot_be_marked_as_used_allows_nothing() {
        let digests = [digest_of("Bash", "ls")];
        let input = call("Bash", json!({ "command": "ls" }));
        let missing = std::env::temp_dir().join(crate::util::uuid_v4());
        assert_eq!(super::hook_answer(&input, &missing, &digests, false), None);
        assert_eq!(super::hook_answer(&input, Path::new(""), &[], false), None);
    }

    #[test]
    fn a_file_that_was_allowed_can_be_read_again_in_the_turn() {
        let digests = [digest_of("Read", "/work/[id]/page.tsx")];
        let input = call("Read", json!({ "file_path": "/work/[id]/page.tsx" }));
        let used = used_folder();
        for _ in 0..2 {
            assert!(super::hook_answer(&input, &used.0, &digests, false).is_some());
        }
    }

    #[test]
    fn the_marks_of_a_turn_are_its_own_and_go_with_it() {
        let temp = std::env::temp_dir();
        let run_id = crate::util::uuid_v4();
        let used = UsedFolder::for_run(&temp, &run_id).expect("a folder");
        assert!(UsedFolder::for_run(&temp, &run_id).is_none());
        assert!(UsedFolder::for_run(&temp, "../x").is_none());
        assert!(is_first_use(&used.0, "mark"));
        drop(used);
        assert!(!used_folder_in(&temp, &run_id).exists());
    }

    fn windows(version: Option<&str>) -> ClaudeHost {
        ClaudeHost {
            is_windows: true,
            version: version.map(str::to_string),
        }
    }

    fn hook_in(settings: &str) -> Value {
        let parsed: Value = serde_json::from_str(settings).expect("settings are json");
        parsed["hooks"]["PreToolUse"][0]["hooks"][0].clone()
    }

    fn windows_hook(allows: &[String]) -> impl Fn(&str, &str, Value) -> bool {
        let settings = once_allows_of(allows, true)
            .hook_settings(
                Some(r"C:\Program Files\Goodboy\goodboy.exe"),
                Path::new(r"C:\Temp\used"),
                &windows(Some("2.1.300")),
            )
            .expect("settings");
        let digests: Vec<String> = hook_in(&settings)["args"]
            .as_array()
            .expect("args")
            .iter()
            .skip(2)
            .filter_map(|arg| arg.as_str().map(str::to_string))
            .collect();
        move |cwd: &str, tool: &str, input: Value| {
            let call = json!({ "cwd": cwd, "tool_name": tool, "tool_input": input });
            super::hook_answer(&call.to_string(), &used_folder().0, &digests, true).is_some()
        }
    }

    #[test]
    fn on_windows_the_hook_is_a_program_with_arguments_and_no_shell() {
        let exe = r"C:\Program Files\Goodboy\goodboy.exe";
        let used = r"C:\Users\Acme Dev\Temp\goodboy-once\run-1";
        let allows = once_allows_of(&strings(&["Bash(git status)"]), true);
        let settings = |version: Option<&str>| {
            hook_in(
                &allows
                    .hook_settings(Some(exe), Path::new(used), &windows(version))
                    .expect("settings"),
            )
        };
        let digest = digest_of("Bash", "git status");
        for version in ["2.1.295", "2.1.354", "2.2.0"] {
            let hook = settings(Some(version));
            assert_eq!(hook["command"], json!(exe), "{version}");
            assert_eq!(
                hook["args"],
                json!(["allow-once-hook", used, digest]),
                "{version}"
            );
            assert_eq!(hook["onFailure"], json!("block"), "{version}");
        }
        let without_failure = settings(Some("2.1.139"));
        assert_eq!(without_failure["command"], json!(exe));
        assert!(without_failure.get("args").is_some());
        assert!(without_failure.get("onFailure").is_none());
        for version in [Some("2.1.138"), Some("2.1.41"), Some("unreadable"), None] {
            let hook = settings(version);
            assert!(hook.get("args").is_none(), "{version:?}");
            assert!(hook.get("onFailure").is_none(), "{version:?}");
            assert_eq!(
                hook["command"],
                json!(format!("'{exe}' allow-once-hook '{used}' {digest}")),
                "{version:?}"
            );
        }
    }

    #[test]
    fn elsewhere_the_hook_stays_one_shell_line_whatever_the_version() {
        let allows = once_allows_of(&strings(&["Bash(git status)"]), false);
        for version in [None, Some("2.1.354".to_string())] {
            let host = ClaudeHost {
                is_windows: false,
                version,
            };
            let hook = hook_in(
                &allows
                    .hook_settings(Some("/opt/goodboy"), Path::new("/tmp/used"), &host)
                    .expect("settings"),
            );
            let digest = digest_of("Bash", "git status");
            assert_eq!(
                hook,
                json!({
                    "type": "command",
                    "command": format!("'/opt/goodboy' allow-once-hook '/tmp/used' {digest}"),
                    "timeout": 10,
                })
            );
        }
    }

    #[test]
    fn a_powershell_command_is_allowed_once_as_it_was_shown_and_never_in_the_other_shell() {
        let shown = "Remove-Item build -Recurse";
        let is_allowed = windows_hook(&[exact("PowerShell", "command", shown)]);
        let cwd = r"C:\work\ledger-core";
        assert!(is_allowed(cwd, "PowerShell", json!({ "command": shown })));
        for other in [
            "remove-item build -recurse",
            "Remove-Item build -Recurse; ls",
        ] {
            assert!(!is_allowed(cwd, "PowerShell", json!({ "command": other })));
        }
        assert!(!is_allowed(cwd, "Bash", json!({ "command": shown })));
        let whole = json!({ "command": shown }).to_string();
        let allows = once_allows_of(&[exact("PowerShell", "*", &whole)], true);
        assert!(allows.turn_wide_tools().is_empty());
    }

    #[test]
    fn a_file_on_windows_is_the_same_file_in_every_spelling_and_no_other() {
        let cwd = r"C:\work\ledger-core";
        for shown in [
            "app/(auth)/page.tsx",
            r"app\(auth)\page.tsx",
            r"C:\work\ledger-core\app\(auth)\page.tsx",
        ] {
            let is_allowed = windows_hook(&[exact("Edit", "file_path", shown)]);
            for path in [
                r"C:\work\ledger-core\app\(auth)\page.tsx",
                "c:/Work/ledger-core/app/(auth)/page.tsx",
                r"\\?\C:\work\ledger-core\app\(auth)\page.tsx",
            ] {
                assert!(
                    is_allowed(cwd, "Edit", json!({ "file_path": path })),
                    "{shown} as {path}"
                );
            }
            for path in [
                r"C:\work\ledger-core-2\app\(auth)\page.tsx",
                r"C:\work\notify-relay\app\(auth)\page.tsx",
                r"C:\work\ledger-core\app\(auth)\page.tsx.bak",
                r"C:\work\ledger-core\app\(auth)\page.tsx:hidden",
                r"D:\work\ledger-core\app\(auth)\page.tsx",
            ] {
                assert!(
                    !is_allowed(cwd, "Edit", json!({ "file_path": path })),
                    "{shown} as {path}"
                );
            }
        }
    }

    #[test]
    fn a_change_on_windows_is_allowed_with_the_text_that_was_shown_and_no_other() {
        let shown = json!({ "file_path": "src/a.ts", "old_string": "A", "new_string": "B/c" });
        let is_allowed = windows_hook(&[exact("Edit", "*", &shown.to_string())]);
        let edit = |path: &str, new: &str| {
            is_allowed(
                r"C:\work\ledger-core",
                "Edit",
                json!({ "file_path": path, "old_string": "A", "new_string": new }),
            )
        };
        assert!(edit(r"C:\work\ledger-core\src\a.ts", "B/c"));
        assert!(edit(r"src\a.ts", "B/c"));
        assert!(!edit(r"C:\work\ledger-core\src\a.ts", "b/c"));
        assert!(!edit(r"C:\work\ledger-core\src\a.ts", r"B\c"));
        assert!(!edit(r"C:\work\ledger-core\src\b.ts", "B/c"));
    }

    #[test]
    fn a_path_elsewhere_is_compared_letter_by_letter() {
        let digests = [digest_of("Edit", "src/a.ts")];
        let edit = |path: &str| hook_answer(&call("Edit", json!({ "file_path": path })), &digests);
        assert!(edit("/work/ledger-core/src/a.ts").is_some());
        for path in ["/work/ledger-core/src/A.ts", r"/work/ledger-core/src\a.ts"] {
            assert!(edit(path).is_none(), "{path}");
        }
    }
}
