use super::long_text;
use super::protocol::{
    self, help_text, parse_argv, ArgvOutcome, QueryRequest, QueryResponse, MOUNT_ENV, RUN_ENV,
    SESSION_ENV, SUBCOMMAND, WORKSPACE_ENV,
};

pub(crate) fn dispatch() -> Option<i32> {
    let tokens: Vec<String> = std::env::args().skip(1).collect();
    let argv = query_argv(&tokens)?;
    match run(&argv) {
        Ok(out) => {
            println!("{}", out);
            Some(0)
        }
        Err(error) => {
            eprintln!("{}", error);
            Some(1)
        }
    }
}

#[cfg(feature = "query-program")]
pub(crate) fn explain() -> i32 {
    eprintln!("{}", help_text(None));
    2
}

fn query_argv(tokens: &[String]) -> Option<Vec<String>> {
    let (first, rest) = tokens.split_first()?;
    (first == SUBCOMMAND).then(|| rest.to_vec())
}

fn with_texts(argv: &[String], is_windows: bool) -> Result<Vec<String>, String> {
    if !is_windows {
        return Ok(argv.to_vec());
    }
    long_text::with_files_read(argv, long_text::bytes_of)
}

fn run(argv: &[String]) -> Result<String, String> {
    let argv = &with_texts(argv, cfg!(windows))?;
    let parsed = match parse_argv(argv)? {
        ArgvOutcome::Help => return Ok(help_text(help_provider(argv))),
        ArgvOutcome::Parsed(parsed) => parsed,
    };
    let workspace_id = named_value(argv, "workspace")
        .or_else(|| std::env::var(WORKSPACE_ENV).ok())
        .unwrap_or_default();
    if workspace_id.trim().is_empty() {
        return Err(format!(
            "no workspace: {} is unset, pass --workspace <id>",
            WORKSPACE_ENV
        ));
    }
    let project = project_scope(&parsed.args, argv);
    let receipt = long_text::receipt_of(&parsed).filter(|_| cfg!(windows));
    let args = with_whole_paths(parsed.args, std::env::current_dir().ok());
    let request = QueryRequest {
        workspace_id: workspace_id.trim().to_string(),
        session_id: std::env::var(SESSION_ENV)
            .unwrap_or_default()
            .trim()
            .to_string(),
        project,
        mount: bound_value(argv, "mount", MOUNT_ENV),
        run_id: optional_bound_value(argv, "run", RUN_ENV),
        provider: parsed.provider,
        verb: parsed.verb,
        args,
    };
    let response = ask(&request)?;
    if !response.ok {
        return Err(refusal(&response));
    }
    let data = response.data.unwrap_or(serde_json::Value::Null);
    if named_flag(argv, "json") {
        return serde_json::to_string_pretty(&with_receipt(data, receipt))
            .map_err(|error| error.to_string());
    }
    let answer = std::iter::once(render(&data)).chain(receipt);
    let said: Vec<String> = answer.filter(|part| !part.is_empty()).collect();
    Ok(said.join("\n"))
}

#[cfg(all(test, windows))]
pub(crate) fn said_to(argv: &[String]) -> String {
    run(argv).unwrap_or_else(|refusal| refusal)
}

fn with_receipt(mut data: serde_json::Value, receipt: Option<String>) -> serde_json::Value {
    if let (Some(fields), Some(receipt)) = (data.as_object_mut(), receipt) {
        fields.insert("received".to_string(), receipt.into());
    }
    data
}

fn bound_value(argv: &[String], name: &str, variable: &str) -> String {
    optional_bound_value(argv, name, variable).unwrap_or_default()
}

fn optional_bound_value(argv: &[String], name: &str, variable: &str) -> Option<String> {
    named_value(argv, name)
        .or_else(|| std::env::var(variable).ok())
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
}

fn help_provider(argv: &[String]) -> Option<&str> {
    argv.iter()
        .map(String::as_str)
        .find(|token| !token.starts_with('-'))
        .filter(|token| protocol::providers().contains(token))
}

fn project_scope(
    args: &std::collections::BTreeMap<String, serde_json::Value>,
    argv: &[String],
) -> String {
    match args.contains_key("project") {
        true => String::new(),
        false => named_value(argv, "project")
            .unwrap_or_default()
            .trim()
            .to_string(),
    }
}

fn with_whole_paths(
    mut args: std::collections::BTreeMap<String, serde_json::Value>,
    folder: Option<std::path::PathBuf>,
) -> std::collections::BTreeMap<String, serde_json::Value> {
    let Some(folder) = folder else {
        return args;
    };
    let files = args
        .get_mut("file")
        .and_then(serde_json::Value::as_array_mut)
        .into_iter()
        .flatten();
    for file in files {
        let whole = file
            .as_str()
            .map(|path| folder.join(path).to_string_lossy().into_owned());
        if let Some(whole) = whole {
            *file = whole.into();
        }
    }
    args
}

fn refusal(response: &QueryResponse) -> String {
    let mut lines: Vec<String> = vec![response
        .error
        .clone()
        .unwrap_or_else(|| "the bridge refused the request".to_string())];
    if let Some(code) = &response.code {
        lines.push(format!("code: {}", code));
    }
    if let Some(candidates) = &response.candidates {
        lines.push(format!(
            "candidates: {}",
            serde_json::to_string(candidates).unwrap_or_default()
        ));
    }
    lines.join("\n")
}

fn named_value(argv: &[String], name: &str) -> Option<String> {
    let flag = format!("--{}", name);
    let inline = format!("--{}=", name);
    let mut index = 0;
    while index < argv.len() {
        let token = argv[index].as_str();
        if let Some(value) = token.strip_prefix(inline.as_str()) {
            return Some(value.to_string());
        }
        if token == flag {
            return argv.get(index + 1).cloned();
        }
        index += 1;
    }
    None
}

fn named_flag(argv: &[String], name: &str) -> bool {
    let flag = format!("--{}", name);
    argv.iter().any(|token| token == &flag)
}

#[cfg(any(unix, windows))]
fn bridge_address() -> Result<String, String> {
    use super::protocol::SOCKET_ENV;

    std::env::var(SOCKET_ENV).map_err(|_| {
        format!(
            "{} is unset: run this inside a Goodboy agent, or start the Goodboy app",
            SOCKET_ENV
        )
    })
}

#[cfg(unix)]
fn ask(request: &QueryRequest) -> Result<QueryResponse, String> {
    let socket = bridge_address()?;
    let stream = std::os::unix::net::UnixStream::connect(&socket)
        .map_err(|error| format!("cannot reach Goodboy at {}: {}", socket, error))?;
    exchange(stream, request)
}

#[cfg(windows)]
fn ask(request: &QueryRequest) -> Result<QueryResponse, String> {
    let pipe = bridge_address()?;
    super::pipe::ask(std::ffi::OsStr::new(&pipe), request)
}

#[cfg(not(any(unix, windows)))]
fn ask(_request: &QueryRequest) -> Result<QueryResponse, String> {
    Err("the Goodboy query bridge runs on macOS, Linux and Windows only".to_string())
}

pub(super) fn exchange<S: std::io::Read + std::io::Write>(
    mut stream: S,
    request: &QueryRequest,
) -> Result<QueryResponse, String> {
    use std::io::{BufRead, BufReader};

    let mut payload = serde_json::to_string(request).map_err(|error| error.to_string())?;
    payload.push('\n');
    stream
        .write_all(payload.as_bytes())
        .map_err(|error| error.to_string())?;
    stream.flush().map_err(|error| error.to_string())?;
    let mut line = String::new();
    BufReader::new(stream)
        .read_line(&mut line)
        .map_err(|error| error.to_string())?;
    if line.trim().is_empty() {
        return Err("Goodboy closed the connection without answering".to_string());
    }
    serde_json::from_str(&line).map_err(|error| format!("unreadable answer: {}", error))
}

fn render(value: &serde_json::Value) -> String {
    match value {
        serde_json::Value::Null => String::new(),
        serde_json::Value::String(text) => text.clone(),
        serde_json::Value::Bool(flag) => flag.to_string(),
        serde_json::Value::Number(number) => number.to_string(),
        serde_json::Value::Array(items) => items
            .iter()
            .map(render_entry)
            .collect::<Vec<String>>()
            .join("\n\n"),
        serde_json::Value::Object(_) => render_entry(value),
    }
}

fn render_entry(value: &serde_json::Value) -> String {
    let serde_json::Value::Object(fields) = value else {
        return render(value);
    };
    let mut lines: Vec<String> = Vec::new();
    for (key, field) in fields {
        let rendered = match field {
            serde_json::Value::String(text) => text.clone(),
            serde_json::Value::Null => continue,
            serde_json::Value::Array(items) if items.is_empty() => continue,
            other => serde_json::to_string(other).unwrap_or_default(),
        };
        if rendered.contains('\n') {
            lines.push(format!("{}:\n{}", key, rendered));
            continue;
        }
        lines.push(format!("{}: {}", key, rendered));
    }
    lines.join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn owned(tokens: &[&str]) -> Vec<String> {
        tokens.iter().map(|token| token.to_string()).collect()
    }

    #[test]
    fn a_text_is_read_from_a_file_on_windows_only() {
        let argv: Vec<String> = ["linear", "comment-create", "--body-file=gone.md"]
            .map(str::to_string)
            .to_vec();

        assert_eq!(with_texts(&argv, false), Ok(argv.clone()));
        assert!(with_texts(&argv, true)
            .expect_err("no such file")
            .contains("gone.md"));
    }

    #[test]
    fn a_file_is_sent_with_its_whole_path() {
        let folder = std::env::temp_dir();
        let whole = folder.join("b.png").to_string_lossy().into_owned();
        let args = std::collections::BTreeMap::from([(
            "file".to_string(),
            serde_json::json!(["a.png", whole]),
        )]);

        let sent = with_whole_paths(args, Some(folder.clone()));

        assert_eq!(
            sent["file"],
            serde_json::json!([folder.join("a.png").to_string_lossy(), whole])
        );
    }

    #[test]
    fn the_query_subcommand_hands_the_rest_of_argv_to_the_client() {
        let tokens = owned(&["query", "linear", "issue", "ENG-1"]);

        assert_eq!(
            query_argv(&tokens),
            Some(owned(&["linear", "issue", "ENG-1"]))
        );
    }

    #[test]
    fn a_bare_launch_or_another_first_token_leaves_the_app_alone() {
        assert_eq!(query_argv(&[]), None);
        assert_eq!(query_argv(&owned(&["--version"])), None);
        assert_eq!(query_argv(&owned(&["linear", "issue"])), None);
    }

    #[test]
    fn the_subcommand_with_nothing_after_it_asks_for_help() {
        let argv = query_argv(&owned(&["query"])).expect("the query subcommand");

        assert!(argv.is_empty());
        assert!(run(&argv).expect("help").contains("usage:"));
    }

    #[test]
    fn the_workspace_override_is_read_from_argv_in_both_spellings() {
        let spaced = vec!["--workspace".to_string(), "ws-1".to_string()];
        let inline = vec!["--workspace=ws-2".to_string()];

        assert_eq!(named_value(&spaced, "workspace").as_deref(), Some("ws-1"));
        assert_eq!(named_value(&inline, "workspace").as_deref(), Some("ws-2"));
        assert_eq!(named_value(&[], "workspace"), None);
    }

    #[test]
    fn the_project_scope_is_read_from_argv_on_a_verb_without_a_project_argument() {
        let args = std::collections::BTreeMap::new();
        let argv = owned(&["linear", "issue", "ENG-1", "--project", "app"]);

        assert_eq!(project_scope(&args, &argv), "app");
        assert_eq!(
            project_scope(&args, &owned(&["linear", "issue", "ENG-1"])),
            ""
        );
    }

    #[test]
    fn a_verb_that_owns_a_project_argument_keeps_it_and_sets_no_scope() {
        let mut args = std::collections::BTreeMap::new();
        args.insert("project".to_string(), serde_json::json!("group/app"));
        let argv = owned(&["gitlab", "issue", "--project", "group/app", "--iid", "42"]);

        assert_eq!(project_scope(&args, &argv), "");
    }

    #[test]
    fn a_refusal_prints_its_machine_code_and_the_mounts_the_caller_can_choose_from() {
        let response = QueryResponse {
            ok: false,
            data: None,
            error: Some("this session holds more than one mount".to_string()),
            code: Some("ambiguous_mount".to_string()),
            candidates: Some(serde_json::json!([{ "mountId": "mount-1" }])),
        };

        let printed = refusal(&response);

        assert!(printed.contains("more than one mount"));
        assert!(printed.contains("code: ambiguous_mount"));
        assert!(printed.contains("mount-1"));
    }

    #[test]
    fn a_plain_refusal_prints_only_its_message() {
        let printed = refusal(&QueryResponse::failed("unknown project: app"));

        assert_eq!(printed, "unknown project: app");
    }

    #[test]
    fn the_turn_mount_is_inherited_from_the_environment_and_argv_still_wins() {
        let variable = "GOODBOY_TEST_BOUND_MOUNT";
        std::env::set_var(variable, "  mount-turn  ");

        assert_eq!(bound_value(&[], "mount", variable), "mount-turn");
        assert_eq!(
            bound_value(&["--mount=mount-other".to_string()], "mount", variable),
            "mount-other"
        );

        std::env::remove_var(variable);
        assert_eq!(bound_value(&[], "mount", variable), "");
    }

    #[test]
    fn a_missing_or_blank_run_binding_is_absent() {
        let variable = "GOODBOY_TEST_BOUND_RUN";
        std::env::remove_var(variable);

        assert_eq!(optional_bound_value(&[], "run", variable), None);
        assert_eq!(
            optional_bound_value(&["--run=   ".to_string()], "run", variable),
            None
        );

        std::env::set_var(variable, " run-turn ");
        assert_eq!(
            optional_bound_value(&[], "run", variable).as_deref(),
            Some("run-turn")
        );
        std::env::remove_var(variable);
    }

    #[test]
    fn the_mount_override_is_read_from_argv_in_both_spellings() {
        let spaced = vec!["--mount".to_string(), "mount-1".to_string()];
        let inline = vec!["--mount=mount-2".to_string()];

        assert_eq!(named_value(&spaced, "mount").as_deref(), Some("mount-1"));
        assert_eq!(named_value(&inline, "mount").as_deref(), Some("mount-2"));
        assert_eq!(named_value(&[], "mount"), None);
    }

    #[test]
    fn a_provider_named_before_help_narrows_the_help_text() {
        let argv = vec!["linear".to_string(), "--help".to_string()];

        assert_eq!(help_provider(&argv), Some("linear"));
        assert_eq!(help_provider(&["--help".to_string()]), None);
    }

    #[cfg(unix)]
    fn answer_over_a_socket(reply: &'static str) -> (Result<QueryResponse, String>, String) {
        use std::io::{BufRead, Write};

        let (client, server) = std::os::unix::net::UnixStream::pair().expect("a socket pair");
        let app = std::thread::spawn(move || {
            let mut reader = std::io::BufReader::new(&server);
            let mut line = String::new();
            reader.read_line(&mut line).expect("a request line");
            (&server).write_all(reply.as_bytes()).expect("a reply");
            line
        });
        let request = QueryRequest {
            workspace_id: "ws-acme".to_string(),
            session_id: String::new(),
            project: String::new(),
            mount: String::new(),
            run_id: None,
            provider: "linear".to_string(),
            verb: "issue".to_string(),
            args: Default::default(),
        };
        let outcome = exchange(client, &request);
        (outcome, app.join().expect("the app side"))
    }

    #[cfg(unix)]
    #[test]
    fn the_client_sends_one_json_line_and_reads_one_json_line_back() {
        let (outcome, sent) = answer_over_a_socket("{\"ok\":true,\"data\":\"ENG-1\"}\n");

        assert!(sent.ends_with('\n'));
        assert_eq!(sent.matches('\n').count(), 1);
        let sent: QueryRequest = serde_json::from_str(&sent).expect("a request");
        assert_eq!(sent.verb, "issue");
        let response = outcome.expect("an answer");
        assert!(response.ok);
        assert_eq!(response.data, Some(serde_json::json!("ENG-1")));
    }

    #[cfg(unix)]
    #[test]
    fn a_closed_connection_without_an_answer_is_an_error() {
        let (outcome, _) = answer_over_a_socket("");

        assert_eq!(
            outcome.expect_err("no answer"),
            "Goodboy closed the connection without answering"
        );
    }

    #[test]
    fn the_receipt_joins_an_answer_that_has_fields_and_no_other() {
        let receipt = || Some("received body: 2 characters".to_string());

        assert_eq!(
            with_receipt(serde_json::json!({ "id": 1 }), receipt()),
            serde_json::json!({ "id": 1, "received": "received body: 2 characters" })
        );
        assert_eq!(
            with_receipt(serde_json::json!([1]), receipt()),
            serde_json::json!([1])
        );
        assert_eq!(
            with_receipt(serde_json::json!({ "id": 1 }), None),
            serde_json::json!({ "id": 1 })
        );
    }

    #[test]
    fn a_string_answer_prints_as_itself_and_not_as_quoted_json() {
        let rendered = render(&serde_json::json!("a unified diff"));

        assert_eq!(rendered, "a unified diff");
    }

    #[test]
    fn an_object_prints_one_readable_field_per_line() {
        let rendered = render(&serde_json::json!({
            "identifier": "ENG-1",
            "title": "ship the bridge",
            "assignee": null
        }));

        assert!(rendered.contains("identifier: ENG-1"));
        assert!(rendered.contains("title: ship the bridge"));
        assert!(!rendered.contains("assignee"));
    }

    #[test]
    fn a_list_separates_its_entries_with_a_blank_line() {
        let rendered = render(&serde_json::json!([{ "id": "a" }, { "id": "b" }]));

        assert_eq!(rendered, "id: a\n\nid: b");
    }

    #[test]
    fn a_multiline_field_keeps_its_own_lines_under_its_key() {
        let rendered = render(&serde_json::json!({ "description": "one\ntwo" }));

        assert_eq!(rendered, "description:\none\ntwo");
    }
}
