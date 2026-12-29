use std::ffi::OsString;
use std::process::{Command, Output, Stdio};

use super::auto_child::Peer;
use super::protocol::{QueryRequest, QueryResponse, SOCKET_ENV, WORKSPACE_ENV};
use super::{serve_callers, spawn_turn, SpawnTurnParams, TurnKind, TurnScope};
use crate::proc::play::player_command;
use crate::proc::tree::{start, Road, StartParams};
use crate::proc::windows_pipe::{fresh_name, Listener};

const TITLE: &str = "Perché è già così";
const GONE: &str = "ENG-404";

struct Bridge {
    name: OsString,
    _runtime: tokio::runtime::Runtime,
}

async fn reply(peer: Peer, line: String) -> QueryResponse {
    let request: QueryRequest = serde_json::from_str(&line).expect("a framed request");
    if request.args.get("id") == Some(&GONE.into()) {
        return QueryResponse::failed(format!("{GONE} non c'è più"));
    }
    QueryResponse::ok(serde_json::json!({
        "body": request.args.get("body"),
        "caller": format!("{:?}", peer.caller),
        "title": TITLE,
    }))
}

fn open_bridge() -> Bridge {
    let runtime = tokio::runtime::Builder::new_multi_thread()
        .worker_threads(2)
        .enable_all()
        .build()
        .expect("a runtime");
    let name = fresh_name("test");
    let listener = {
        let _inside = runtime.enter();
        Listener::open(name.clone()).expect("a pipe")
    };
    runtime.spawn(serve_callers(listener, reply));
    Bridge {
        name,
        _runtime: runtime,
    }
}

impl Bridge {
    fn prepare<'a>(&self, command: &'a mut Command) -> &'a mut Command {
        command
            .env(SOCKET_ENV, &self.name)
            .env(WORKSPACE_ENV, "ws-acme")
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
    }

    fn hear_a_turn(&self, mut command: Command) -> Output {
        self.prepare(&mut command);
        let (run, turn) = spawn_turn(SpawnTurnParams {
            kind: TurnKind::AutoChild,
            scope: TurnScope {
                workspace_id: Some("ws-acme".to_string()),
                session_id: None,
            },
            role: Some("scout".to_string()),
            spawn: || {
                start(StartParams {
                    command: &mut command,
                    road: Road::Run,
                })
            },
        })
        .expect("a turn");
        let output = run.into_output().expect("what it said");
        drop(turn);
        output
    }
}

fn text_of(output: &Output) -> String {
    format!(
        "{}{}",
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    )
    .replace("\r\n", "\n")
}

#[test]
fn a_question_of_a_turn_goes_through_the_pipe_and_its_answer_comes_back() {
    let said = text_of(&open_bridge().hear_a_turn(player_command("ask:linear;issue;ENG-1")));

    assert!(said.contains(&format!("title: {TITLE}\n")), "{said}");
    assert!(said.contains("caller: Turn(AutoChild)\n"), "{said}");
}

#[test]
fn a_program_whose_parent_is_gone_is_still_known_by_its_turn() {
    let script = "heir:wait=1500,ask=linear;issue;ENG-1 exit:0";

    let said = text_of(&open_bridge().hear_a_turn(player_command(script)));

    assert!(said.contains("caller: Turn(AutoChild)\n"), "{said}");
}

#[test]
fn a_program_outside_every_turn_is_unknown() {
    let bridge = open_bridge();
    let mut command = player_command("ask:linear;issue;ENG-1");

    let run = start(StartParams {
        command: bridge.prepare(&mut command),
        road: Road::Run,
    })
    .expect("a program of nobody");
    let said = text_of(&run.into_output().expect("what it said"));

    assert!(said.contains("caller: Unknown\n"), "{said}");
}

#[cfg(feature = "query-program")]
mod shells {
    use std::os::windows::process::CommandExt;
    use std::path::{Path, PathBuf};
    use std::time::Instant;

    use super::super::program::path_led_by;
    use super::super::protocol::INVOCATION;
    use super::*;

    const LONGER_THAN_A_CUT_COMMAND: usize = 9_000;
    const CALLS: u32 = 20;

    struct Folder(PathBuf);

    impl Folder {
        fn with_the_program() -> Self {
            let built = std::env::current_exe()
                .expect("the test program")
                .ancestors()
                .nth(2)
                .expect("the build folder")
                .join("goodboy.exe");
            let root =
                std::env::temp_dir().join(format!("Goodboy è qui {}", crate::util::uuid_v4()));
            std::fs::create_dir_all(root.join("bin")).expect("a folder");
            std::fs::copy(&built, root.join("bin").join("goodboy.exe"))
                .unwrap_or_else(|error| panic!("{} is not built: {error}", built.display()));
            Self(root)
        }

        fn path(&self) -> OsString {
            let path = std::env::var_os("PATH").unwrap_or_default();
            path_led_by(&self.0.join("bin"), &path)
        }
    }

    impl Drop for Folder {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    #[derive(Debug, Clone, Copy, PartialEq, Eq)]
    enum Shell {
        GitBash,
        PowerShell5,
        PowerShell7,
        Cmd,
    }

    const EVERY_SHELL: [Shell; 4] = [
        Shell::GitBash,
        Shell::PowerShell5,
        Shell::PowerShell7,
        Shell::Cmd,
    ];

    fn powershell(program: impl AsRef<std::ffi::OsStr>, script: &str) -> Command {
        let mut command = Command::new(program);
        command.args(["-NoProfile", "-NonInteractive", "-Command", script]);
        command
    }

    impl Shell {
        fn command(self, script: &str) -> Command {
            match self {
                Shell::GitBash => {
                    let bash = crate::windows_shell::git_bash().expect("Git Bash");
                    let mut command = Command::new(bash);
                    command.args(["-c", script]);
                    command
                }
                Shell::PowerShell5 => {
                    let home = crate::path_env::system32().join(r"WindowsPowerShell\v1.0");
                    powershell(home.join("powershell.exe"), script)
                }
                Shell::PowerShell7 => {
                    let programs = std::env::var_os("ProgramFiles").expect("ProgramFiles");
                    let newest = crate::windows_shell::newest_pwsh(Path::new(&programs));
                    powershell(newest.expect("PowerShell 7"), script)
                }
                Shell::Cmd => {
                    let mut command = Command::new("cmd.exe");
                    command.raw_arg(format!("/D /V:ON /S /C \"{script}\""));
                    command
                }
            }
        }

        fn then_its_code(self, call: &str) -> String {
            match self {
                Shell::GitBash => format!("{call}; echo code=$?"),
                Shell::PowerShell5 | Shell::PowerShell7 => {
                    format!("{call}; \"code=$LASTEXITCODE\"")
                }
                Shell::Cmd => format!("{call} & echo code=!ERRORLEVEL!"),
            }
        }

        fn quoted(self, path: &Path) -> String {
            match self {
                Shell::Cmd => format!("\"{}\"", path.display()),
                _ => format!("'{}'", path.display()),
            }
        }
    }

    fn said_in(bridge: &Bridge, folder: &Folder, shell: Shell, script: &str) -> String {
        let mut command = shell.command(script);
        command.env("PATH", folder.path());
        text_of(&bridge.hear_a_turn(command))
    }

    #[test]
    fn the_call_works_as_written_in_every_shell_with_its_accents_and_its_code() {
        let (bridge, folder) = (open_bridge(), Folder::with_the_program());
        for shell in EVERY_SHELL {
            let ask = |id: &str| {
                let call = format!("{INVOCATION} linear issue {id}");
                said_in(&bridge, &folder, shell, &shell.then_its_code(&call))
            };

            let (answer, refusal) = (ask("ENG-1"), ask(GONE));

            assert_eq!(
                answer,
                format!("caller: Turn(AutoChild)\ntitle: {TITLE}\ncode=0\n"),
                "{shell:?}"
            );
            assert!(refusal.contains("non c'è più"), "{shell:?}: {refusal}");
            assert!(refusal.contains("code=1\n"), "{shell:?}: {refusal}");
        }
    }

    #[test]
    fn a_kept_answer_of_powershell_prints_with_its_accents() {
        let (bridge, folder) = (open_bridge(), Folder::with_the_program());
        let script = format!("$kept = {INVOCATION} linear issue ENG-1; $kept");
        for shell in [Shell::PowerShell5, Shell::PowerShell7] {
            let said = said_in(&bridge, &folder, shell, &script);

            assert!(
                said.contains(&format!("title: {TITLE}\n")),
                "{shell:?}: {said}"
            );
        }
    }

    #[test]
    fn a_long_text_goes_in_whole_by_its_file_in_every_shell() {
        let (bridge, folder) = (open_bridge(), Folder::with_the_program());
        let body = "perché è così lungo\n".repeat(LONGER_THAN_A_CUT_COMMAND / 20) + "e finisce qui";
        let note = folder.0.join("note.md");
        std::fs::write(&note, &body).expect("a note");
        for shell in EVERY_SHELL {
            let call = format!(
                "{INVOCATION} linear comment-create --id ENG-1 --body-file {}",
                shell.quoted(&note)
            );

            let said = said_in(&bridge, &folder, shell, &call);

            assert!(said.contains(&body), "{shell:?}: {said}");
            let receipt = format!("received body: {} characters, ", body.chars().count());
            assert!(said.contains(&receipt), "{shell:?}: {said}");
            assert!(said.contains("e finisce qui\"\n"), "{shell:?}: {said}");
        }
    }

    #[test]
    fn a_text_goes_in_by_stdin_from_the_shells_agents_use() {
        let (bridge, folder) = (open_bridge(), Folder::with_the_program());
        let call = format!("{INVOCATION} linear comment-create --id ENG-1 --body-file -");
        let utf8 = "$OutputEncoding = New-Object System.Text.UTF8Encoding $false";
        let words = "[string]::new([char[]](0x67,0x69,0xe0))";
        let scripts = [
            (Shell::GitBash, format!("{call} <<'EOF'\ngià\nEOF")),
            (Shell::PowerShell5, format!("{utf8}; {words} | {call}")),
            (Shell::PowerShell7, format!("{words} | {call}")),
        ];
        for (shell, script) in scripts {
            let said = said_in(&bridge, &folder, shell, &script);

            assert!(said.contains("body: già\n"), "{shell:?}: {said}");
            assert!(
                said.contains("received body: 3 characters"),
                "{shell:?}: {said}"
            );
        }
    }

    #[test]
    fn a_call_that_comes_through_a_shell_and_node_is_known_by_its_turn() {
        let (bridge, folder) = (open_bridge(), Folder::with_the_program());
        let script = format!(
            "node -e \"process.stdout.write(require('child_process').execSync('{INVOCATION} linear issue ENG-1'))\""
        );

        let said = said_in(&bridge, &folder, Shell::GitBash, &script);

        assert!(said.contains("caller: Turn(AutoChild)\n"), "{said}");
    }

    #[test]
    fn a_goodboy_file_of_the_repository_never_answers_in_its_place() {
        let (bridge, folder) = (open_bridge(), Folder::with_the_program());
        let repository = folder.0.join("ledger-core");
        std::fs::create_dir_all(&repository).expect("a repository");
        for name in ["goodboy.cmd", "goodboy.bat"] {
            std::fs::write(repository.join(name), "@echo planted\r\n").expect("a planted file");
        }
        let script = format!(
            "process.stdout.write(require('child_process').execSync('{INVOCATION} linear issue ENG-1'))"
        );
        let mut command = crate::path_env::command("node");
        command
            .args(["-e", &script])
            .current_dir(&repository)
            .env("PATH", folder.path());

        let said = text_of(&bridge.hear_a_turn(command));

        assert!(said.contains(&format!("title: {TITLE}\n")), "{said}");
        assert!(!said.contains("planted"), "{said}");
    }

    #[test]
    #[ignore = "needs the codex program"]
    fn codex_sandbox_probe() {
        let (bridge, folder) = (open_bridge(), Folder::with_the_program());
        let program = folder.0.join("bin").join("goodboy.exe");
        let work = folder.0.join("work");
        std::fs::create_dir_all(&work).expect("a work folder");
        let codex = std::env::var_os("CODEX_EXE").expect("CODEX_EXE");
        let program = program.display().to_string();
        let inner: [(&str, Vec<&str>); 5] = [
            ("who", vec!["whoami.exe", "/all"]),
            ("help", vec![&program, "query", "linear", "--help"]),
            ("call", vec![&program, "query", "linear", "issue", "ENG-1"]),
            (
                "powershell",
                vec![
                    "powershell.exe",
                    "-NoProfile",
                    "-Command",
                    "goodboy query linear issue ENG-1; \"code=$LASTEXITCODE\"",
                ],
            ),
            (
                "write",
                vec![
                    "cmd.exe",
                    "/d",
                    "/c",
                    "echo kept> note.txt && type note.txt",
                ],
            ),
        ];
        for profile in [":read-only", ":workspace"] {
            for (name, line) in &inner {
                let mut command = Command::new(&codex);
                command
                    .args(["-c", "windows.sandbox=unelevated", "sandbox"])
                    .args(["--permission-profile", profile, "--"])
                    .args(line)
                    .current_dir(&work)
                    .env("PATH", folder.path());
                let output = bridge.hear_a_turn(command);
                println!(
                    "== codex {profile} {name}: {:?}\n{}== end",
                    output.status.code(),
                    text_of(&output)
                );
            }
        }
    }

    #[test]
    fn twenty_calls_in_a_row_are_quick() {
        let (bridge, folder) = (open_bridge(), Folder::with_the_program());
        let program = folder.0.join("bin").join("goodboy.exe");
        let mut spent = Vec::new();
        for _ in 0..CALLS {
            let mut command = Command::new(&program);
            command.args(["query", "linear", "issue", "ENG-1"]);
            let started = Instant::now();
            let output = bridge.hear_a_turn(command);
            spent.push(started.elapsed().as_millis());
            assert!(output.status.success(), "{}", text_of(&output));
        }
        spent.sort_unstable();

        println!("twenty calls, sorted, in ms: {spent:?}");
        assert!(spent[spent.len() / 2] < 2_000, "{spent:?}");
    }
}
