use serde::Deserialize;

#[derive(Debug, Deserialize, Clone, Default, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct RoleToolsArgs {
    #[serde(default)]
    pub tools: Vec<String>,
    #[serde(default)]
    pub allowed: Vec<String>,
    #[serde(default)]
    pub denied: Vec<String>,
    #[serde(default)]
    pub is_grant_only: bool,
}

impl RoleToolsArgs {
    pub(crate) fn has_shell(&self) -> bool {
        self.tools.iter().any(|tool| tool == "Bash")
    }
}

const QUERY_BIN_QUOTED: &str = "\"$GOODBOY_BIN\"";
const QUERY_BIN_BARE: &str = "$GOODBOY_BIN";

fn listable_bin(exe: Option<&str>) -> Option<&str> {
    exe.filter(|path| !path.is_empty() && !path.contains([',', '(', ')', '\n']))
}

pub(crate) fn shell_quoted(bin: &str) -> String {
    format!("'{}'", bin.replace('\'', "'\\''"))
}

fn is_plain_word(bin: &str) -> bool {
    bin.chars()
        .all(|c| c.is_ascii_alphanumeric() || matches!(c, '/' | '.' | '_' | '-'))
}

pub(crate) fn with_query_bin(patterns: &[String], exe: Option<&str>) -> Vec<String> {
    let mut out: Vec<String> = Vec::with_capacity(patterns.len());
    let mut push = |pattern: String| {
        if !out.contains(&pattern) {
            out.push(pattern);
        }
    };
    for pattern in patterns {
        push(pattern.clone());
        let Some(bin) = listable_bin(exe) else {
            continue;
        };
        if !pattern.contains(QUERY_BIN_BARE) {
            continue;
        }
        let quoted = shell_quoted(bin);
        let bare_marked = pattern.replace(QUERY_BIN_QUOTED, QUERY_BIN_BARE);
        push(bare_marked.replace(QUERY_BIN_BARE, &quoted));
        if is_plain_word(bin) {
            push(bare_marked.replace(QUERY_BIN_BARE, bin));
        }
    }
    out
}

pub(crate) fn prompt_with_query_bin(prompt: &str, exe: Option<&str>) -> String {
    match listable_bin(exe) {
        Some(bin) => prompt.replace(QUERY_BIN_QUOTED, &shell_quoted(bin)),
        None => prompt.to_string(),
    }
}

pub(crate) fn grant_only(role_tools: Option<&RoleToolsArgs>) -> Option<&RoleToolsArgs> {
    role_tools.filter(|tools| tools.is_grant_only && !tools.tools.is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(not(windows))]
    fn shell() -> std::process::Command {
        std::process::Command::new("sh")
    }

    #[cfg(windows)]
    fn shell() -> std::process::Command {
        std::process::Command::new(crate::windows_shell::git_bash().expect("git bash"))
    }

    #[test]
    fn the_call_of_windows_is_ruled_and_told_as_the_agent_types_it() {
        let exe = Some(r"C:\Apps\Goodboy\bin\goodboy.exe");
        let patterns = vec!["Bash(goodboy query github pr-comments:*)".to_string()];
        let prompt = "Read threads with `goodboy query github pr-comments`.";

        assert_eq!(with_query_bin(&patterns, exe), patterns);
        assert_eq!(prompt_with_query_bin(prompt, exe), prompt);
    }

    #[test]
    fn a_grant_only_set_needs_a_tool_list() {
        let empty = RoleToolsArgs {
            is_grant_only: true,
            ..RoleToolsArgs::default()
        };
        assert!(grant_only(Some(&empty)).is_none());
        let listed = RoleToolsArgs {
            tools: vec!["Read".to_string(), "Bash".to_string()],
            is_grant_only: true,
            ..RoleToolsArgs::default()
        };
        assert!(grant_only(Some(&listed)).is_some_and(RoleToolsArgs::has_shell));
        assert!(grant_only(None).is_none());
    }

    #[test]
    fn a_query_pattern_also_names_the_binary_path_so_the_cli_can_match_it() {
        let patterns = vec![
            "Bash(\"$GOODBOY_BIN\" query github pr-comments:*)".to_string(),
            "Bash($GOODBOY_BIN query github pr-comments:*)".to_string(),
            "Bash(git log:*)".to_string(),
        ];
        let out = with_query_bin(&patterns, Some("/Apps/Good boy.app/goodboy"));
        assert_eq!(
            out,
            vec![
                "Bash(\"$GOODBOY_BIN\" query github pr-comments:*)".to_string(),
                "Bash('/Apps/Good boy.app/goodboy' query github pr-comments:*)".to_string(),
                "Bash($GOODBOY_BIN query github pr-comments:*)".to_string(),
                "Bash(git log:*)".to_string(),
            ]
        );
        let plain = with_query_bin(&patterns[..1], Some("/opt/goodboy"));
        assert!(plain.contains(&"Bash('/opt/goodboy' query github pr-comments:*)".to_string()));
        assert!(plain.contains(&"Bash(/opt/goodboy query github pr-comments:*)".to_string()));
    }

    #[test]
    fn a_path_the_flag_list_cannot_hold_is_never_listed() {
        let patterns = vec!["Bash(\"$GOODBOY_BIN\" query github pr:*)".to_string()];
        assert_eq!(with_query_bin(&patterns, Some("/a,b/goodboy")), patterns);
        assert_eq!(with_query_bin(&patterns, None), patterns);
        assert_eq!(
            prompt_with_query_bin("run \"$GOODBOY_BIN\" query", Some("/a(b)/goodboy")),
            "run \"$GOODBOY_BIN\" query"
        );
    }

    #[test]
    fn the_prompt_names_the_binary_path_in_place_of_the_variable() {
        assert_eq!(
            prompt_with_query_bin(
                "Run `\"$GOODBOY_BIN\" query github pr-comments`.",
                Some("/opt/goodboy")
            ),
            "Run `'/opt/goodboy' query github pr-comments`."
        );
    }

    #[test]
    fn a_path_with_a_dollar_and_a_quote_stays_one_literal_word() {
        let exe = Some("/opt/Acme$QUERY_SUFFIX/it's/goodboy");
        let spelled = "'/opt/Acme$QUERY_SUFFIX/it'\\''s/goodboy'";
        let patterns = vec!["Bash(\"$GOODBOY_BIN\" query github pr:*)".to_string()];
        let out = with_query_bin(&patterns, exe);
        assert_eq!(
            out,
            vec![
                patterns[0].clone(),
                format!("Bash({spelled} query github pr:*)"),
            ]
        );
        assert_eq!(
            prompt_with_query_bin("Run `\"$GOODBOY_BIN\" query github pr`.", exe),
            format!("Run `{spelled} query github pr`.")
        );
        let words = shell()
            .arg("-c")
            .arg(format!("printf %s {spelled}"))
            .env("QUERY_SUFFIX", "elsewhere")
            .output()
            .expect("sh runs");
        assert_eq!(
            String::from_utf8_lossy(&words.stdout),
            "/opt/Acme$QUERY_SUFFIX/it's/goodboy"
        );
    }
}
