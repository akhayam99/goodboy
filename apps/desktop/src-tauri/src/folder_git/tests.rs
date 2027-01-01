use super::plan::EntryKind;
use super::{
    author_name_blocking, first_commit_plan_blocking, make_first_commit_blocking, probe_blocking,
    scaffold, CommitAuthor, FirstCommitArgs, FolderGitError, PlanStart, ProbeState,
    FALLBACK_AUTHOR_EMAIL, FALLBACK_AUTHOR_NAME,
};
use std::path::{Path, PathBuf};

pub(super) fn temp_root(name: &str) -> PathBuf {
    let root = std::env::temp_dir().join(format!(
        "goodboy-folder-git-{name}-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    std::fs::create_dir_all(&root).unwrap();
    crate::util::native_path::canonicalize(root).unwrap()
}

pub(super) fn write(root: &Path, relative: &str, body: &str) {
    let path = root.join(relative);
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(path, body).unwrap();
}

pub(super) fn git_out(cwd: &Path, args: &[&str]) -> String {
    let out = crate::path_env::command("git")
        .args(args)
        .current_dir(cwd)
        .env("LC_ALL", "C")
        .output()
        .unwrap();
    String::from_utf8(out.stdout).unwrap().trim().to_string()
}

pub(super) fn acme_web(name: &str) -> PathBuf {
    let root = temp_root(name);
    write(&root, "package.json", "{}");
    write(&root, "README.md", "# acme-web");
    write(&root, "src/index.ts", "export {};");
    write(&root, "src/app/page.tsx", "export {};");
    write(&root, "public/logo.svg", "<svg/>");
    write(
        &root,
        "node_modules/left-pad/index.js",
        "module.exports = 1;",
    );
    write(&root, "node_modules/left-pad/test.pem", "cert");
    write(&root, "dist/index.js", "built");
    write(&root, ".env", "API_TOKEN=northwind-fixture");
    write(&root, "config/.env.local", "TOKEN=northwind");
    write(&root, "keys/deploy.pem", "pem");
    write(&root, ".DS_Store", "finder");
    root
}

fn args(root: &Path, include: &[&str]) -> FirstCommitArgs {
    FirstCommitArgs {
        path: root.to_string_lossy().into_owned(),
        include: include.iter().map(|key| (*key).to_string()).collect(),
    }
}

pub(super) fn committed(root: &Path) -> Vec<String> {
    git_out(root, &["ls-tree", "-r", "--name-only", "HEAD"])
        .lines()
        .map(str::to_string)
        .collect()
}

#[test]
fn the_plan_groups_what_goes_in_and_what_stays_out() {
    let root = acme_web("plan");

    let plan = first_commit_plan_blocking(&root.to_string_lossy()).unwrap();

    assert_eq!(plan.start, PlanStart::NoGit);
    assert_eq!(plan.branch, "main");
    let summary: Vec<(EntryKind, &str, u32, bool)> = plan
        .entries
        .iter()
        .map(|entry| {
            (
                entry.kind,
                entry.key.as_str(),
                entry.files,
                entry.can_toggle,
            )
        })
        .collect();
    assert_eq!(
        summary,
        vec![
            (EntryKind::Included, "src/", 2, false),
            (EntryKind::Included, "public/", 1, false),
            (EntryKind::Included, ".", 2, false),
            (EntryKind::Dependencies, "node_modules/", 1, true),
            (EntryKind::Output, "dist/", 1, true),
            (EntryKind::Secret, "*.pem", 2, false),
            (EntryKind::Secret, ".env", 2, false),
            (EntryKind::System, ".DS_Store", 1, false),
        ]
    );
    assert!(!plan.has_ignore_file);
    assert!(!root.join(".git").exists());
    assert!(!root.join(".gitignore").exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn the_plan_leaves_out_the_same_folders_the_other_readers_know() {
    let paths: Vec<String> = [
        "notes.md",
        ".venv/lib/site.py",
        ".next/cache/page.js",
        ".turbo/log.txt",
        "coverage/index.html",
        "packages/app/vendor/lib.go",
        "docs/build/guide.md",
    ]
    .iter()
    .map(|path| path.to_string())
    .collect();

    let plan = super::plan::plan_entries(&paths, false);

    let left_out: Vec<(EntryKind, &str)> = plan
        .iter()
        .filter(|entry| entry.is_left_out)
        .map(|entry| (entry.kind, entry.key.as_str()))
        .collect();
    assert_eq!(
        left_out,
        vec![
            (EntryKind::Dependencies, ".venv/"),
            (EntryKind::Dependencies, "vendor/"),
            (EntryKind::Output, ".next/"),
            (EntryKind::Output, ".turbo/"),
            (EntryKind::Output, "coverage/"),
        ]
    );
    assert!(plan
        .iter()
        .any(|entry| entry.key == "docs/" && !entry.is_left_out));
}

#[test]
fn the_first_commit_keeps_every_secret_out_and_writes_the_ignore_file() {
    let root = acme_web("secrets");

    let made = make_first_commit_blocking(&args(&root, &[])).unwrap();

    let files = committed(&root);
    assert!(files.contains(&"src/index.ts".to_string()));
    assert!(files.contains(&".gitignore".to_string()));
    assert!(files.iter().all(|path| !path.contains(".env")));
    assert!(files.iter().all(|path| !path.ends_with(".pem")));
    assert!(files.iter().all(|path| !path.starts_with("node_modules/")));
    assert!(files.iter().all(|path| !path.starts_with("dist/")));
    assert_eq!(made.files, u32::try_from(files.len()).unwrap());
    assert_eq!(made.branch, "main");
    assert_eq!(git_out(&root, &["symbolic-ref", "--short", "HEAD"]), "main");
    let ignore = std::fs::read_to_string(root.join(".gitignore")).unwrap();
    for line in [
        "node_modules/",
        "/dist/",
        ".env",
        ".env.*",
        "*.pem",
        ".DS_Store",
    ] {
        assert!(ignore.lines().any(|found| found == line), "missing {line}");
    }
    assert!(git_out(&root, &["remote"]).is_empty());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_dependency_folder_goes_in_only_when_asked_and_its_secrets_still_stay_out() {
    let root = acme_web("include");

    make_first_commit_blocking(&args(&root, &["node_modules/"])).unwrap();

    let files = committed(&root);
    assert!(files.contains(&"node_modules/left-pad/index.js".to_string()));
    assert!(!files.contains(&"node_modules/left-pad/test.pem".to_string()));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn an_ignore_file_that_is_not_utf_8_keeps_its_bytes_in_the_first_commit() {
    let root = acme_web("ignore-bytes");
    let original: Vec<u8> = b"caf\xe9/\n".to_vec();
    std::fs::write(root.join(".gitignore"), &original).unwrap();

    make_first_commit_blocking(&args(&root, &[])).unwrap();

    let written = std::fs::read(root.join(".gitignore")).unwrap();
    assert!(written.starts_with(&original));
    assert!(written.windows(13).any(|part| part == b"node_modules/"));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_secret_can_never_be_asked_into_the_first_commit() {
    let root = acme_web("ask-secret");

    let refused = make_first_commit_blocking(&args(&root, &[".env"])).unwrap_err();

    assert!(matches!(refused, FolderGitError::UnknownEntry(_)));
    assert!(!root.join(".git").exists());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn the_fallback_author_signs_when_git_has_no_identity() {
    let root = acme_web("fallback");
    let mut plan = first_commit_plan_blocking(&root.to_string_lossy()).unwrap();
    plan.author = CommitAuthor {
        name: FALLBACK_AUTHOR_NAME.to_string(),
        email: FALLBACK_AUTHOR_EMAIL.to_string(),
        is_fallback: true,
    };

    scaffold(&root, &plan, &[]).unwrap();

    assert_eq!(
        git_out(&root, &["log", "-1", "--format=%an <%ae>"]),
        "Goodboy <goodboy@localhost>"
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn the_plan_names_the_identity_git_would_use() {
    let root = temp_root("identity");
    write(&root, "notes.md", "hello");
    git_out(&root, &["init", "-q"]);
    git_out(&root, &["config", "user.name", "Dana Reyes"]);
    git_out(&root, &["config", "user.email", "dana@acme.dev"]);

    let plan = first_commit_plan_blocking(&root.to_string_lossy()).unwrap();

    assert_eq!(plan.start, PlanStart::NoCommits);
    assert_eq!(
        plan.author,
        CommitAuthor {
            name: "Dana Reyes".to_string(),
            email: "dana@acme.dev".to_string(),
            is_fallback: false,
        }
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[cfg(unix)]
#[test]
fn a_failed_first_commit_takes_git_back_out_of_the_folder() {
    use std::os::unix::fs::PermissionsExt;
    let root = acme_web("undo");
    write(&root, ".gitignore", "*.log\n");
    let locked = root.join("src/locked.ts");
    std::fs::write(&locked, "secret sauce").unwrap();
    std::fs::set_permissions(&locked, std::fs::Permissions::from_mode(0o000)).unwrap();

    let failed = make_first_commit_blocking(&args(&root, &[]));

    std::fs::set_permissions(&locked, std::fs::Permissions::from_mode(0o644)).unwrap();
    assert!(failed.is_err());
    assert!(!root.join(".git").exists());
    assert_eq!(
        std::fs::read_to_string(root.join(".gitignore")).unwrap(),
        "*.log\n"
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[cfg(unix)]
#[test]
fn a_failed_first_commit_in_an_empty_repository_keeps_its_git_folder() {
    use std::os::unix::fs::PermissionsExt;
    let root = temp_root("undo-empty");
    write(&root, "notes.md", "hello");
    git_out(&root, &["init", "-q"]);
    let locked = root.join("locked.md");
    std::fs::write(&locked, "draft").unwrap();
    std::fs::set_permissions(&locked, std::fs::Permissions::from_mode(0o000)).unwrap();

    let failed = make_first_commit_blocking(&args(&root, &[]));

    std::fs::set_permissions(&locked, std::fs::Permissions::from_mode(0o644)).unwrap();
    assert!(failed.is_err());
    assert!(root.join(".git").is_dir());
    assert!(!root.join(".gitignore").exists());
    assert!(git_out(&root, &["ls-files", "--cached"]).is_empty());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn the_first_commit_in_an_empty_repository_keeps_its_branch() {
    let root = temp_root("empty-repo");
    write(&root, "notes.md", "hello");
    git_out(&root, &["init", "-q"]);
    git_out(&root, &["symbolic-ref", "HEAD", "refs/heads/trunk"]);

    let made = make_first_commit_blocking(&args(&root, &[])).unwrap();

    assert_eq!(made.branch, "trunk");
    assert!(committed(&root).contains(&"notes.md".to_string()));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_tracked_folder_or_one_inside_a_repository_is_refused() {
    let root = acme_web("refuse");
    make_first_commit_blocking(&args(&root, &[])).unwrap();
    std::fs::create_dir_all(root.join("docs")).unwrap();

    let again = make_first_commit_blocking(&args(&root, &[])).unwrap_err();
    let inside = first_commit_plan_blocking(&root.join("docs").to_string_lossy()).unwrap_err();

    assert!(matches!(again, FolderGitError::AlreadyTracked(_)));
    assert!(matches!(inside, FolderGitError::InsideRepository(_)));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn the_probe_tells_no_git_an_empty_repository_commits_and_a_repository_above() {
    let root = temp_root("probe");
    write(&root, "notes.md", "hello");
    std::fs::create_dir_all(root.join("handbook")).unwrap();

    let none = probe_blocking(&root.to_string_lossy()).unwrap();
    git_out(&root, &["init", "-q"]);
    let empty = probe_blocking(&root.to_string_lossy()).unwrap();
    make_first_commit_blocking(&args(&root, &[])).unwrap();
    git_out(
        &root,
        &[
            "remote",
            "add",
            "origin",
            "https://github.com/acme/acme-notes.git",
        ],
    );
    let tracked = probe_blocking(&root.to_string_lossy()).unwrap();
    let above = probe_blocking(&root.join("handbook").to_string_lossy()).unwrap();

    assert_eq!(none.state, ProbeState::None);
    assert_eq!(empty.state, ProbeState::Empty);
    assert_eq!(empty.commit_count, 0);
    assert_eq!(tracked.state, ProbeState::Tracked);
    assert_eq!(tracked.commit_count, 1);
    assert_eq!(
        tracked.remote_url.as_deref(),
        Some("https://github.com/acme/acme-notes.git")
    );
    assert_eq!(above.state, ProbeState::Above);
    assert_eq!(
        above.root_path.as_deref().map(Path::new),
        Some(root.as_path())
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn the_probe_tells_a_remote_with_a_branch_from_an_address_alone() {
    let root = temp_root("probe-remote-branch");
    let path = root.to_string_lossy().into_owned();
    write(&root, "notes.md", "hello");
    let has_branch = || probe_blocking(&path).unwrap().has_remote_branch;

    assert!(!has_branch());
    git_out(&root, &["init", "-q"]);
    assert!(!has_branch());
    make_first_commit_blocking(&args(&root, &[])).unwrap();
    git_out(
        &root,
        &["remote", "add", "origin", "https://example.com/acme.git"],
    );
    assert!(!has_branch());
    git_out(&root, &["update-ref", "refs/remotes/origin/main", "HEAD"]);
    assert!(has_branch());
    git_out(
        &root,
        &[
            "symbolic-ref",
            "refs/remotes/origin/HEAD",
            "refs/remotes/origin/main",
        ],
    );
    assert!(has_branch());
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn the_probe_writes_nothing_in_the_folder() {
    let root = temp_root("probe-read-only");
    write(&root, "notes.md", "hello");

    probe_blocking(&root.to_string_lossy()).unwrap();
    first_commit_plan_blocking(&root.to_string_lossy()).unwrap();

    let names: Vec<String> = std::fs::read_dir(&root)
        .unwrap()
        .flatten()
        .map(|entry| entry.file_name().to_string_lossy().into_owned())
        .collect();
    assert_eq!(names, vec!["notes.md".to_string()]);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_repository_nested_in_the_folder_stays_out_of_the_first_commit() {
    let root = acme_web("nested");
    write(&root, "widgets/index.ts", "export {};");
    git_out(&root.join("widgets"), &["init", "-q"]);

    let plan = first_commit_plan_blocking(&root.to_string_lossy()).unwrap();
    make_first_commit_blocking(&args(&root, &[])).unwrap();

    assert_eq!(plan.nested, ["widgets"]);
    assert!(plan
        .entries
        .iter()
        .any(|entry| entry.kind == EntryKind::Repository && entry.key == "widgets/"));
    assert!(committed(&root)
        .iter()
        .all(|path| !path.starts_with("widgets")));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn the_name_in_git_is_read_and_an_empty_one_is_none() {
    let root = acme_web("author-name");
    git_out(&root, &["init"]);
    git_out(&root, &["config", "user.name", "Sam Rivera"]);
    let path = root.to_string_lossy().into_owned();

    assert_eq!(
        author_name_blocking(&path).unwrap(),
        Some("Sam Rivera".to_string())
    );
    git_out(&root, &["config", "user.name", " "]);
    assert_eq!(author_name_blocking(&path).unwrap(), None);
    std::fs::remove_dir_all(root).unwrap();
}

const SHARED_NAMES: &str =
    include_str!("../../../../../packages/core/src/auto/secret-name.fixture.json");

#[derive(serde::Deserialize)]
struct SecretNames {
    secret: Vec<String>,
    plain: Vec<String>,
}

#[test]
fn a_secret_name_is_told_apart_as_in_the_list_the_typescript_side_is_tested_against() {
    let names: SecretNames = serde_json::from_str(SHARED_NAMES).unwrap();

    assert!(!names.secret.is_empty() && !names.plain.is_empty());
    for name in &names.secret {
        assert!(super::is_secret_name(name), "{name}");
    }
    for name in &names.plain {
        assert!(!super::is_secret_name(name), "{name}");
    }
}

#[test]
fn a_secret_in_capital_letters_stays_out_on_a_disk_that_tells_case_apart_too() {
    let root = temp_root("capital-secrets");
    git_out(&root, &["init", "-q"]);
    git_out(&root, &["config", "core.ignorecase", "false"]);
    write(&root, "README.md", "# ledger-core");
    let secrets = [
        ".ENV",
        "config/.Env.Local",
        "keys/DEPLOY.PEM",
        "keys/Cert.PFX",
        "keys/server.pem",
        "keys/ID_RSA",
        "keys/Credentials.JSON",
    ];
    for name in secrets {
        write(&root, name, "northwind");
    }

    let plan = first_commit_plan_blocking(&root.to_string_lossy()).unwrap();
    make_first_commit_blocking(&args(&root, &[])).unwrap();

    let shown: Vec<(&str, u32)> = plan
        .entries
        .iter()
        .filter(|entry| entry.kind == EntryKind::Secret)
        .map(|entry| (entry.key.as_str(), entry.files))
        .collect();
    assert_eq!(
        shown,
        [
            ("*.pem", 2),
            (".env", 2),
            ("*.pfx", 1),
            ("credentials.json", 1),
            ("id_rsa", 1),
        ]
    );
    assert_eq!(committed(&root), [".gitignore", "README.md"]);
    for name in secrets {
        assert!(super::is_ignored(&root, name).unwrap(), "{name}");
    }
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_folder_named_like_a_secret_goes_in_as_the_preview_says() {
    let root = temp_root("secret-folders");
    let inside = [
        "src/Credentials/form.ts",
        "src/credentials/deep/id_rsa/[draft] a.ts",
        "docs/old.key/notes.md",
        "deploy/.env.d/readme.md",
    ];
    let secrets = [
        "credentials",
        "src/Credentials/credentials",
        "tls.key",
        "docs/old.key/tls.key",
        ".env",
        "deploy/.env.d/.env.local",
        "id_rsa",
    ];
    for name in inside.iter().chain(&secrets) {
        write(&root, name, "northwind");
    }

    let plan = first_commit_plan_blocking(&root.to_string_lossy()).unwrap();
    let shown: u32 = plan
        .entries
        .iter()
        .filter(|entry| !entry.is_left_out)
        .map(|entry| entry.files)
        .sum();
    make_first_commit_blocking(&args(&root, &[])).unwrap();

    let files = committed(&root);
    assert_eq!(shown, 4);
    assert_eq!(files.len(), 5, "{files:?}");
    for name in secrets {
        assert!(super::is_ignored(&root, name).unwrap(), "{name}");
    }
    std::fs::remove_dir_all(root).unwrap();
}

#[cfg(unix)]
#[test]
fn a_file_with_a_star_in_its_name_goes_in_from_a_folder_named_like_a_secret() {
    let root = temp_root("secret-folder-star");
    let name = "src/id_rsa/[draft] *.ts";
    write(&root, name, "northwind");
    write(&root, "id_rsa", "northwind");

    make_first_commit_blocking(&args(&root, &[])).unwrap();

    assert_eq!(committed(&root), [".gitignore", name]);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_look_counts_for_the_version_git_add_writes_also_with_windows_line_ends() {
    let root = super::publish_tests::harborline("look-line-ends");
    git_out(&root, &["config", "core.autocrlf", "false"]);
    for name in [".npmrc", "app/.npmrc"] {
        write(&root, name, "registry=https://example.com\r\n");
    }
    super::publish_tests::save(&root, "Add registry");
    git_out(&root, &["config", "core.autocrlf", "true"]);
    write(&root, ".npmrc", "registry=https://example.com/dana\r\n");
    write(&root, "app/.npmrc", "registry=https://example.com/app\r\n");
    let objects = || git_out(&root, &["count-objects"]);
    let before = objects();

    let plan = super::publish_plan::publish_plan_blocking(&root.to_string_lossy()).unwrap();
    let seen: Vec<super::history::LookedAt> = plan
        .history_secrets
        .iter()
        .map(|secret| super::history::LookedAt {
            path: secret.path.clone(),
            blobs: secret
                .versions
                .iter()
                .map(|version| version.blob.clone())
                .collect(),
        })
        .collect();
    let written = objects();
    let made = super::publish_plan::commit_looked_at(&root.to_string_lossy(), &[], &seen);

    assert_eq!(written, before);
    assert!(made.is_ok(), "{:?}", made.err());
    for secret in &plan.history_secrets {
        let blob = git_out(&root, &["rev-parse", &format!("HEAD:{}", secret.path)]);
        assert_eq!(secret.versions[0].blob, blob, "{}", secret.path);
    }
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn twelve_secret_files_are_read_with_as_many_git_calls_as_one() {
    use super::secret_contents::{read_blobs, HeldKey, SecretHint};
    use crate::worktree::git_argv_log;
    let root = super::publish_tests::harborline("read-at-once");
    let key = format!("-----BEGIN {} KEY-----\nabc\n", "PRIVATE");
    let mut texts: Vec<String> = (0..12).map(|index| format!("registry={index}\n")).collect();
    texts.extend([String::new(), key, "no line end".to_string()]);
    for (index, text) in texts.iter().enumerate() {
        write(&root, &format!("app{index}/.npmrc"), text);
    }
    std::fs::write(root.join("bytes"), [0, 10, 255, 10]).unwrap();
    super::publish_tests::save(&root, "registries");
    let blob_of = |path: &str| git_out(&root, &["rev-parse", &format!("HEAD:{path}")]);
    let mut blobs: Vec<String> = (0..texts.len())
        .map(|index| blob_of(&format!("app{index}/.npmrc")))
        .collect();
    blobs.extend([
        blob_of("bytes"),
        blob_of("app0"),
        "0".repeat(40),
        blob_of("bytes"),
    ]);
    let asked: Vec<&str> = blobs.iter().map(String::as_str).collect();

    git_argv_log::reset();
    let found = read_blobs(&root, &asked).unwrap();

    assert_eq!(git_argv_log::recorded().len(), 2);
    assert_eq!(found.len(), blobs.len() - 1);
    for (index, blob) in blobs.iter().enumerate() {
        let held = (index == 13).then_some(HeldKey::PrivateKey);
        let hint = (index > 14).then_some(SecretHint::Unreadable);
        assert_eq!(found[blob].held, held, "{index}");
        if index != 13 {
            assert_eq!(found[blob].hint, hint, "{index}");
        }
    }
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn every_name_that_begins_like_an_env_file_stays_out() {
    let root = temp_root("envoy");
    for name in [
        ".envoy.yaml",
        ".environment.md",
        "env.md",
        ".env",
        ".envrc",
        ".envrc.local",
        ".env-old",
        ".env_ci",
    ] {
        write(&root, name, "northwind");
    }

    make_first_commit_blocking(&args(&root, &[])).unwrap();

    assert_eq!(committed(&root), [".gitignore", "env.md"]);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn an_env_file_that_is_an_example_by_its_name_goes_in_and_the_real_ones_stay_out() {
    let root = temp_root("env-example");
    let examples = [
        ".env.dist",
        ".env.example",
        ".env.local.example",
        "app/.env.sample",
        "app/.env.template",
    ];
    let secrets = [
        ".env",
        ".env.local",
        ".env.production",
        ".env.example.local",
        "app/.env",
    ];
    for name in examples.iter().chain(&secrets) {
        write(&root, name, "TOKEN=northwind");
    }

    make_first_commit_blocking(&args(&root, &[])).unwrap();

    let mut expected: Vec<&str> = examples.to_vec();
    expected.push(".gitignore");
    expected.sort_unstable();
    assert_eq!(committed(&root), expected);
    for name in examples.iter().chain(&secrets) {
        assert!(
            super::is_secret_name(name.rsplit('/').next().unwrap()),
            "{name} is still kept from an agent"
        );
    }
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn the_files_a_system_leaves_behind_stay_out_and_go_in_the_ignore_file() {
    let root = temp_root("system-files");
    git_out(&root, &["init", "-q"]);
    git_out(&root, &["config", "core.ignorecase", "false"]);
    write(&root, "README.md", "# ledger-core");
    let left = [
        ".DS_Store",
        "docs/Thumbs.db",
        "docs/desktop.ini",
        "photos/Desktop.ini",
    ];
    for name in left {
        write(&root, name, "system");
    }

    let plan = first_commit_plan_blocking(&root.to_string_lossy()).unwrap();
    make_first_commit_blocking(&args(&root, &[])).unwrap();

    let shown: Vec<(&str, u32)> = plan
        .entries
        .iter()
        .filter(|entry| entry.kind == EntryKind::System)
        .map(|entry| (entry.key.as_str(), entry.files))
        .collect();
    assert_eq!(
        shown,
        [("desktop.ini", 2), (".DS_Store", 1), ("Thumbs.db", 1)]
    );
    assert_eq!(committed(&root), [".gitignore", "README.md"]);
    for name in left {
        assert!(super::is_ignored(&root, name).unwrap(), "{name}");
    }
    std::fs::remove_dir_all(root).unwrap();
}
