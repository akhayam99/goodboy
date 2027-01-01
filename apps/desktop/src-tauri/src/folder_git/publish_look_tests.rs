use std::path::Path;

use super::history::{HistorySecret, LookedAt};
use super::publish_commit::{commit_all_blocking, commit_read};
use super::publish_plan::{commit_looked_at, publish_plan_blocking, read_publish};
use super::publish_tests::{args, harborline, head, plan, row, save};
use super::secret_contents::{HeldKey, SecretHint};
use super::tests::{committed, git_out, write};
use super::FolderGitError;

fn secrets(root: &Path) -> Vec<HistorySecret> {
    publish_plan_blocking(&root.to_string_lossy())
        .unwrap()
        .history_secrets
}

fn looked_at(root: &Path) -> Vec<LookedAt> {
    secrets(root)
        .iter()
        .map(|secret| LookedAt {
            path: secret.path.clone(),
            blobs: secret
                .versions
                .iter()
                .map(|found| found.blob.clone())
                .collect(),
        })
        .collect()
}

fn commit(root: &Path, seen: &[LookedAt]) -> Result<u32, String> {
    commit_looked_at(&root.to_string_lossy(), &[], seen)
        .map(|agreed| agreed.made.files)
        .map_err(|error| error.to_string())
}

fn private_key() -> String {
    format!("-----BEGIN OPENSSH {} KEY-----\nabc\n", "PRIVATE")
}

#[test]
fn every_version_of_a_file_is_listed_with_its_commit() {
    let root = harborline("look-versions");
    write(
        &root,
        ".npmrc",
        "registry=https://example.com\n\n_authToken=${NPM_TOKEN}\n",
    );
    save(&root, "Add registry");
    git_out(&root, &["checkout", "-q", "-b", "side"]);
    write(&root, ".npmrc", "registry=https://side.example.com\n");
    save(&root, "Side registry");
    git_out(&root, &["checkout", "-q", "main"]);
    write(&root, "notes.md", "hello");
    save(&root, "Notes");
    git_out(&root, &["merge", "-q", "--no-ff", "--no-commit", "side"]);
    write(&root, ".npmrc", "registry=https://merged.example.com\n");
    save(&root, "Merge side");
    std::fs::remove_file(root.join(".npmrc")).unwrap();
    save(&root, "Take it away");

    let found = secrets(&root);

    assert_eq!(found.len(), 1);
    let versions = &found[0].versions;
    let mut titles: Vec<&str> = versions
        .iter()
        .filter_map(|version| version.title.as_deref())
        .collect();
    titles.sort_unstable();
    assert_eq!(titles, ["Add registry", "Merge side", "Side registry"]);
    assert!(versions.iter().all(|version| version
        .commit
        .as_ref()
        .is_some_and(|sha| sha.len() == 40)
        && version.date.is_some()
        && version.held.is_none()));
    let first = versions
        .iter()
        .find(|version| version.title.as_deref() == Some("Add registry"))
        .unwrap();
    assert_eq!(first.hint, Some(SecretHint::Line { line: 3 }));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn eleven_of_twelve_looked_at_still_stops_it() {
    let root = harborline("look-eleven");
    for index in 1..=12 {
        write(
            &root,
            &format!("app{index}/.npmrc"),
            &format!("registry={index}"),
        );
    }
    save(&root, "registries");
    let seen = looked_at(&root);

    let all = commit(&root, &seen);
    let refused = commit(&root, &seen[1..]);

    assert_eq!(seen.len(), 12);
    assert_eq!(all, Ok(14));
    assert_eq!(
        refused.unwrap_err(),
        "app1/.npmrc is in an earlier commit and would go online."
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_file_written_again_after_the_look_stops_it() {
    let root = harborline("look-new-blob");
    write(&root, ".npmrc", "registry=https://example.com");
    save(&root, "Add registry");
    let seen = looked_at(&root);
    write(&root, ".npmrc", "registry=https://dana@example.com");
    let before = head(&root);

    let refused = commit(&root, &seen);
    let waiting = secrets(&root)[0].versions[0].clone();
    let again = commit(&root, &looked_at(&root));

    assert!(refused.unwrap_err().starts_with(".npmrc is in an earlier"));
    assert_eq!(waiting.commit, None);
    assert_eq!(again, Ok(3));
    assert_ne!(head(&root), before);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_key_in_an_older_version_can_never_be_looked_away() {
    let root = harborline("look-old-key");
    write(&root, "deploy/id_rsa_work", &private_key());
    save(&root, "key");
    write(&root, "deploy/id_rsa_work", "moved to the vault");
    save(&root, "no key");

    let held: Vec<Option<HeldKey>> = secrets(&root)[0]
        .versions
        .iter()
        .map(|version| version.held)
        .collect();
    let refused = commit(&root, &looked_at(&root));

    assert_eq!(held, [None, Some(HeldKey::PrivateKey)]);
    assert_eq!(
        refused.unwrap_err(),
        "deploy/id_rsa_work holds a private key and would go online."
    );
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_new_file_that_holds_a_key_has_no_tick_and_one_that_gets_a_key_is_stopped() {
    let root = harborline("look-new-key");
    write(&root, "config/secrets.yaml", &private_key());
    write(&root, "config/prod.env", "MODE=prod");

    let seen = plan(&root);
    let refused = commit_all_blocking(&args(&root, &["config/secrets.yaml"], &[])).unwrap_err();
    let ticked = args(&root, &["config/prod.env"], &[]);
    let read = read_publish(&root.to_string_lossy()).unwrap();
    write(
        &root,
        "config/prod.env",
        &format!("TOKEN=ghp_{}", "a1".repeat(18)),
    );
    let late = commit_read(&read, &ticked).unwrap_err();
    let changed = commit_all_blocking(&ticked).unwrap_err();

    assert!(!row(&seen, "config/secrets.yaml").can_toggle);
    assert!(row(&seen, "config/prod.env").can_toggle);
    assert!(matches!(refused, FolderGitError::UnknownEntry(_)));
    assert_eq!(
        late.to_string(),
        "config/prod.env holds an access token and would go online."
    );
    assert!(matches!(changed, FolderGitError::ListChanged));
    assert_eq!(committed(&root), ["README.md", "src/index.ts"]);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_public_key_goes_online_and_never_asks() {
    let root = harborline("look-public");
    write(&root, "keys/id_rsa.pub", "ssh-rsa AAAA dana@acme.dev");
    save(&root, "public key");
    write(
        &root,
        "keys/id_ed25519_work.pub",
        "ssh-ed25519 AAAA dana@acme.dev",
    );

    let asked = secrets(&root);
    let made = commit(&root, &[]);

    assert!(asked.is_empty());
    assert_eq!(made, Ok(4));
    assert!(super::is_secret_name("id_rsa.pub"));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_tracked_file_that_may_hold_a_secret_asks_and_a_dependency_does_not() {
    let root = harborline("look-likely");
    write(&root, "config/secrets [old].yaml", "mode: prod");
    write(
        &root,
        "node_modules/aws/credentials.js",
        "module.exports = 1;",
    );
    save(&root, "config");

    let asked: Vec<String> = secrets(&root).into_iter().map(|found| found.path).collect();

    assert_eq!(asked, ["config/secrets [old].yaml"]);
    assert!(commit(&root, &[]).is_err());
    assert_eq!(commit(&root, &looked_at(&root)), Ok(4));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
fn a_file_that_is_not_text_says_so_and_can_be_looked_at() {
    let root = harborline("look-binary");
    std::fs::write(root.join("release.jks"), [0xfe, 0xed, 0, 1, 0xff]).unwrap();
    save(&root, "keystore");

    let found = secrets(&root);

    assert_eq!(found[0].versions[0].hint, Some(SecretHint::Unreadable));
    assert_eq!(found[0].versions[0].held, None);
    assert_eq!(commit(&root, &looked_at(&root)), Ok(3));
    std::fs::remove_dir_all(root).unwrap();
}
