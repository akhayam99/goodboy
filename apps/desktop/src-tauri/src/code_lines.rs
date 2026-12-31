use std::collections::HashMap;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

use rusqlite::{Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::db::Db;
use crate::proc::git::Git;
use crate::util::scoped_path::{open_file_within, resolve_within};
use crate::util::MessageError;
use crate::worktree::{read_branch_name, read_default_base};

const MAX_PLACES: usize = 20;
const MAX_FILE_BYTES: u64 = 8 * 1024 * 1024;
const BLAME_TIMEOUT: Duration = Duration::from_secs(10);
const CHANGES_TIMEOUT: Duration = Duration::from_secs(20);
const NO_COMMIT: char = '0';

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CodePlace {
    project_id: String,
    path: String,
    line: Option<u32>,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(
    tag = "kind",
    rename_all = "kebab-case",
    rename_all_fields = "camelCase"
)]
pub enum LineChange {
    Committed {
        sha: String,
        author: String,
        changed_at: i64,
        subject: String,
    },
    Local,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CodePlaceRead {
    is_there: bool,
    change: Option<LineChange>,
    branch: Option<String>,
}

const NOT_THERE: CodePlaceRead = CodePlaceRead {
    is_there: false,
    change: None,
    branch: None,
};

const THERE: CodePlaceRead = CodePlaceRead {
    is_there: true,
    change: None,
    branch: None,
};

fn root_of(
    conn: &Connection,
    workspace_id: &str,
    project_id: &str,
) -> Result<Option<String>, MessageError> {
    conn.query_row(
        "SELECT root_path FROM projects
         WHERE id = ?1 AND workspace_id = ?2 AND disconnected_at IS NULL",
        [project_id, workspace_id],
        |row| row.get(0),
    )
    .optional()
    .map_err(|error| MessageError::Failed(error.to_string()))
}

fn line_count(root: &Path, path: &Path) -> Option<usize> {
    let file = open_file_within(root, path).ok()?;
    let metadata = file.metadata().ok()?;
    if !metadata.is_file() || metadata.len() > MAX_FILE_BYTES {
        return None;
    }
    let mut bytes = Vec::new();
    file.take(MAX_FILE_BYTES).read_to_end(&mut bytes).ok()?;
    let ends = bytes.iter().filter(|byte| **byte == b'\n').count();
    let has_open_line = bytes.last().is_some_and(|byte| *byte != b'\n');
    Some(ends + usize::from(has_open_line))
}

fn parse_blame(raw: &str) -> Option<LineChange> {
    let sha = raw.split_whitespace().next()?.to_string();
    if sha.chars().all(|digit| digit == NO_COMMIT) {
        return Some(LineChange::Local);
    }
    let field = |name: &str| {
        raw.lines()
            .take_while(|line| !line.starts_with('\t'))
            .find_map(|line| line.strip_prefix(name))
            .map(|value| value.trim().to_string())
    };
    Some(LineChange::Committed {
        sha,
        author: field("author ")?,
        changed_at: field("author-time ")?.parse().ok()?,
        subject: field("summary ").unwrap_or_default(),
    })
}

fn left_until(until: Instant) -> Option<Duration> {
    let left = until.saturating_duration_since(Instant::now());
    (!left.is_zero()).then_some(left)
}

fn local_git(cwd: &Path, timeout: Duration) -> Git {
    Git::new()
        .cwd(cwd)
        .batch_auth()
        .english()
        .env("GIT_NO_LAZY_FETCH", "1")
        .env("GIT_ALLOW_PROTOCOL", "")
        .timeout(timeout)
}

fn change_of(file: &Path, line: u32, until: Instant) -> Option<LineChange> {
    let timeout = left_until(until)?.min(BLAME_TIMEOUT);
    let range = format!("{line},{line}");
    let output = local_git(file.parent()?, timeout)
        .args(["blame", "--porcelain", "-L", range.as_str(), "--"])
        .arg(file.file_name()?)
        .output()
        .ok()?;
    if !output.success() {
        return None;
    }
    parse_blame(&output.stdout_lossy())
}

fn place_is_there(root: &Path, path: &Path, line: Option<u32>) -> bool {
    line_count(root, path)
        .is_some_and(|count| line.is_none_or(|line| line > 0 && line as usize <= count))
}

fn other_branch_of(root: &Path, until: Instant) -> Option<String> {
    let read = |args: &[&str]| local_git(root, left_until(until)?).args(args).stdout().ok();
    let main = read_default_base(&read, true)?;
    match read_branch_name(&read) {
        Some(branch) => (branch != main).then_some(branch),
        None => read(&["rev-parse", "--short", "HEAD"]).map(|sha| format!("commit {}", sha.trim())),
    }
}

fn read_changes(places: &mut [(CodePlaceRead, Option<PathBuf>, &CodePlace)], until: Instant) {
    for (read, root, place) in places.iter_mut() {
        let Some(root) = root.as_ref().filter(|_| read.is_there) else {
            continue;
        };
        read.change = place.line.and_then(|line| {
            let file = resolve_within(root, Path::new(&place.path)).ok()?;
            change_of(&file, line, until)
        });
    }
    let mut branches: HashMap<PathBuf, Option<String>> = HashMap::new();
    for (read, root, _) in places.iter_mut() {
        let Some(root) = root.as_ref().filter(|_| read.is_there) else {
            continue;
        };
        read.branch = branches
            .entry(root.clone())
            .or_insert_with(|| other_branch_of(root, until))
            .clone();
    }
}

fn read_places(
    db: &Db,
    workspace_id: &str,
    places: &[CodePlace],
    is_change_read: bool,
) -> Result<Vec<CodePlaceRead>, MessageError> {
    if places.len() > MAX_PLACES {
        return Err(MessageError::Refused(format!(
            "at most {MAX_PLACES} places can be read at once"
        )));
    }
    let roots = {
        let conn =
            db.0.lock()
                .map_err(|_| MessageError::from("the database is not available"))?;
        places
            .iter()
            .map(|place| root_of(&conn, workspace_id, &place.project_id))
            .collect::<Result<Vec<_>, _>>()?
    };
    let mut reads: Vec<_> = places
        .iter()
        .zip(roots)
        .map(|(place, root)| {
            let root = root.map(PathBuf::from);
            let is_there = root
                .as_ref()
                .is_some_and(|root| place_is_there(root, Path::new(&place.path), place.line));
            let read = match is_there {
                true => THERE,
                false => NOT_THERE,
            };
            (read, root, place)
        })
        .collect();
    if is_change_read {
        read_changes(&mut reads, Instant::now() + CHANGES_TIMEOUT);
    }
    Ok(reads.into_iter().map(|(read, ..)| read).collect())
}

#[tauri::command]
pub(crate) async fn code_lines_read(
    app: AppHandle,
    workspace_id: String,
    places: Vec<CodePlace>,
    is_change_read: bool,
) -> Result<Vec<CodePlaceRead>, MessageError> {
    tauri::async_runtime::spawn_blocking(move || {
        read_places(&app.state::<Db>(), &workspace_id, &places, is_change_read)
    })
    .await
    .map_err(|error| MessageError::Failed(error.to_string()))?
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::util::wire_shape::{assert_wire_reads, assert_wire_value};
    use std::fs;
    use std::sync::atomic::AtomicU64;
    use std::sync::Mutex;

    struct Fixture(PathBuf);

    impl Fixture {
        fn new() -> Self {
            let root =
                std::env::temp_dir().join(format!("goodboy-code-lines-{}", rand::random::<u64>()));
            fs::create_dir_all(root.join("ledger-core/src")).unwrap();
            fs::write(root.join("secret.txt"), "one\n").unwrap();
            fs::write(root.join("ledger-core/src/refund.ts"), "a\nb\nc").unwrap();
            Self(root)
        }

        fn project(&self) -> PathBuf {
            self.0.join("ledger-core")
        }

        fn git(&self, args: &[&str]) {
            let output = Git::new()
                .cwd(self.project())
                .args([
                    "-c",
                    "user.name=Omar Teller",
                    "-c",
                    "user.email=omar@acme.example",
                    "-c",
                    "commit.gpgsign=false",
                ])
                .args(args)
                .output()
                .unwrap();
            assert!(output.success(), "{}", output.stderr_redacted());
        }

        fn commit(&self, subject: &str) {
            self.git(&["init", "-b", "main"]);
            self.git(&["add", "."]);
            self.git(&["commit", "-m", subject]);
        }

        fn read(&self, path: &str, line: Option<u32>) -> CodePlaceRead {
            self.read_until(path, line, Instant::now() + CHANGES_TIMEOUT)
        }

        fn read_until(&self, path: &str, line: Option<u32>, until: Instant) -> CodePlaceRead {
            let root = self.project();
            if !place_is_there(&root, Path::new(path), line) {
                return NOT_THERE;
            }
            let place = CodePlace {
                project_id: "here".to_string(),
                path: path.to_string(),
                line,
            };
            let mut reads = [(THERE, Some(root), &place)];
            read_changes(&mut reads, until);
            let [(read, ..)] = reads;
            read
        }
    }

    impl Drop for Fixture {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn a_line_says_who_changed_it_last() {
        let fixture = Fixture::new();
        fixture.commit("Split refunds by tax line (#212)");

        let read = fixture.read("src/refund.ts", Some(3));

        assert!(read.is_there);
        let Some(LineChange::Committed {
            sha,
            author,
            changed_at,
            subject,
        }) = read.change
        else {
            panic!("no commit was read");
        };
        assert_eq!(sha.len(), 40);
        assert_eq!(author, "Omar Teller");
        assert_eq!(subject, "Split refunds by tax line (#212)");
        assert!(changed_at > 1_600_000_000);
    }

    #[test]
    fn a_line_not_committed_yet_is_local() {
        let fixture = Fixture::new();
        fixture.commit("First");
        fs::write(fixture.project().join("src/refund.ts"), "a\nnew\nc").unwrap();

        assert_eq!(
            fixture.read("src/refund.ts", Some(2)).change,
            Some(LineChange::Local)
        );
    }

    #[test]
    fn a_change_and_a_branch_that_come_too_late_are_left_out() {
        let fixture = Fixture::new();
        fixture.commit("First");
        fixture.git(&["switch", "-c", "ada/refund-parts"]);

        let read = fixture.read_until("src/refund.ts", Some(2), Instant::now());

        assert!(read.is_there);
        assert_eq!(read.change, None);
        assert_eq!(read.branch, None);
    }

    #[test]
    fn a_branch_is_told_only_when_it_is_not_the_main_one() {
        let fixture = Fixture::new();
        fixture.commit("First");
        assert_eq!(fixture.read("src/refund.ts", Some(1)).branch, None);

        fixture.git(&["switch", "-c", "ada/refund-parts"]);
        assert_eq!(
            fixture.read("src/refund.ts", None).branch.as_deref(),
            Some("ada/refund-parts")
        );

        fixture.git(&["switch", "--detach"]);
        let branch = fixture.read("src/refund.ts", Some(1)).branch.unwrap();
        assert!(branch.starts_with("commit "), "{branch}");
    }

    #[test]
    fn the_last_change_is_never_fetched() {
        let origin = Fixture::new();
        origin.commit("First");
        fs::write(origin.project().join("src/refund.ts"), "a\nnew\nc").unwrap();
        origin.git(&["commit", "-am", "Second"]);
        origin.git(&["config", "uploadpack.allowFilter", "true"]);
        let clone = Fixture::new();
        fs::remove_dir_all(clone.project()).unwrap();
        let url = format!("file://{}", origin.project().display());
        let cloned = Git::new()
            .cwd(&clone.0)
            .args(["clone", "--filter=blob:none", &url, "ledger-core"])
            .output()
            .unwrap();
        assert!(cloned.success(), "{}", cloned.stderr_redacted());
        let missing = || {
            Git::new()
                .cwd(clone.project())
                .args(["rev-list", "--objects", "--all", "--missing=print"])
                .stdout()
                .unwrap()
                .lines()
                .filter(|line| line.starts_with('?'))
                .count()
        };
        assert_eq!(missing(), 1);

        let read = clone.read("src/refund.ts", Some(1));

        assert!(read.is_there);
        assert_eq!(read.change, None);
        assert_eq!(missing(), 1);
    }

    #[test]
    fn a_folder_with_no_history_still_has_its_file() {
        let fixture = Fixture::new();
        let without_git = fixture.read("src/refund.ts", Some(1));
        fixture.git(&["init", "-b", "main"]);
        let without_commit = fixture.read("src/refund.ts", Some(1));

        for read in [without_git, without_commit] {
            assert!(read.is_there);
            assert_eq!(read.change, None);
        }
    }

    #[test]
    fn a_place_that_is_not_in_the_project_is_not_there() {
        let fixture = Fixture::new();
        let outside = fixture.0.join("secret.txt");
        for (path, line) in [
            ("src/missing.ts", Some(1)),
            ("src/refund.ts", Some(4)),
            ("src/refund.ts", Some(0)),
            ("src", None),
            ("../secret.txt", Some(1)),
            (outside.to_str().unwrap(), Some(1)),
        ] {
            assert_eq!(fixture.read(path, line), NOT_THERE, "{path}");
        }
        assert!(fixture.read("src/refund.ts", None).is_there);
    }

    #[cfg(unix)]
    #[test]
    fn a_link_out_of_the_project_is_not_there() {
        let fixture = Fixture::new();
        std::os::unix::fs::symlink(
            fixture.0.join("secret.txt"),
            fixture.project().join("src/link.ts"),
        )
        .unwrap();

        assert_eq!(fixture.read("src/link.ts", Some(1)), NOT_THERE);
    }

    #[test]
    fn only_a_connected_project_of_the_workspace_is_read() {
        let fixture = Fixture::new();
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE projects (id TEXT, workspace_id TEXT, root_path TEXT, disconnected_at INTEGER);",
        )
        .unwrap();
        let root = fixture.project().to_string_lossy().into_owned();
        for (id, workspace, gone) in [
            ("here", "ws", None),
            ("elsewhere", "other", None),
            ("gone", "ws", Some(1)),
        ] {
            conn.execute(
                "INSERT INTO projects VALUES (?1, ?2, ?3, ?4)",
                rusqlite::params![id, workspace, root, gone],
            )
            .unwrap();
        }
        let db = Db(Mutex::new(conn), PathBuf::new(), AtomicU64::new(0));
        let places: Vec<CodePlace> = ["here", "elsewhere", "gone", "unknown"]
            .iter()
            .map(|id| CodePlace {
                project_id: id.to_string(),
                path: "src/refund.ts".to_string(),
                line: Some(1),
            })
            .collect();

        let read = read_places(&db, "ws", &places, true).unwrap();

        assert_eq!(
            read.iter().map(|place| place.is_there).collect::<Vec<_>>(),
            [true, false, false, false]
        );
        assert!(read_places(&db, "ws", &vec![places[0].clone(); MAX_PLACES + 1], false).is_err());
    }

    #[test]
    fn the_wire_shapes_hold() {
        assert_wire_reads::<CodePlace>(serde_json::json!({
            "projectId": "p1", "path": "src/refund.ts", "line": 12
        }));
        assert_wire_value(
            &CodePlaceRead {
                is_there: true,
                change: Some(LineChange::Committed {
                    sha: "3f9c2d1".to_string(),
                    author: "Omar Teller".to_string(),
                    changed_at: 1_700_000_000,
                    subject: "Split refunds".to_string(),
                }),
                branch: Some("ada/refund-parts".to_string()),
            },
            serde_json::json!({
                "isThere": true,
                "change": {
                    "kind": "committed",
                    "sha": "3f9c2d1",
                    "author": "Omar Teller",
                    "changedAt": 1_700_000_000,
                    "subject": "Split refunds"
                },
                "branch": "ada/refund-parts"
            }),
        );
        assert_wire_value(&LineChange::Local, serde_json::json!({ "kind": "local" }));
    }
}
