use super::composed_name::is_composed_alike;
use crate::proc::rename::replace;
use std::path::Path;

#[cfg(unix)]
fn is_one_entry(left: &Path, right: &Path) -> bool {
    use std::os::unix::fs::MetadataExt;
    match (
        std::fs::symlink_metadata(left),
        std::fs::symlink_metadata(right),
    ) {
        (Ok(left), Ok(right)) => left.dev() == right.dev() && left.ino() == right.ino(),
        _ => false,
    }
}

#[cfg(not(unix))]
fn is_one_entry(left: &Path, right: &Path) -> bool {
    let key = |path: &Path| {
        path.file_name()
            .map(|name| super::disk_name::as_the_disk_reads(&name.to_string_lossy()))
    };
    key(left) == key(right)
}

fn name_on_disk(folder: &Path, name: &str) -> Option<String> {
    let wanted = folder.join(name);
    std::fs::symlink_metadata(&wanted).ok()?;
    let is_spelled_so = super::native_path::canonicalize(&wanted)
        .is_ok_and(|found| found.file_name().is_some_and(|found| found == name));
    if is_spelled_so {
        return Some(name.to_string());
    }
    let Ok(entries) = std::fs::read_dir(folder) else {
        return Some(name.to_string());
    };
    let names: Vec<String> = entries
        .flatten()
        .map(|entry| entry.file_name().to_string_lossy().into_owned())
        .collect();
    if names.iter().any(|found| found == name) {
        return Some(name.to_string());
    }
    names
        .into_iter()
        .find(|found| is_one_entry(&folder.join(found), &wanted))
}

pub(crate) fn path_on_disk(root: &Path, relative: &str) -> Option<String> {
    let mut folder = root.to_path_buf();
    let mut names = Vec::new();
    for part in relative.split('/').filter(|part| !part.is_empty()) {
        let name = name_on_disk(&folder, part)?;
        folder.push(&name);
        names.push(name);
    }
    (!names.is_empty()).then(|| names.join("/"))
}

pub(crate) fn is_spelled_so(root: &Path, relative: &str) -> bool {
    path_on_disk(root, relative).is_some_and(|held| is_composed_alike(&held, relative))
}

fn respell(folder: &Path, found: &str, wanted: &str) -> std::io::Result<()> {
    let target = folder.join(wanted);
    replace(&folder.join(found), &target)?;
    if name_on_disk(folder, wanted).as_deref() != Some(found) {
        return Ok(());
    }
    let aside = folder.join(format!("{wanted}.{}.tmp", super::uuid_v4()));
    if replace(&target, &aside).is_err() {
        return Ok(());
    }
    replace(&aside, &target).inspect_err(|_| {
        let _ = replace(&aside, &folder.join(found));
    })
}

pub(crate) fn give_spelling(root: &Path, relative: &str) -> std::io::Result<()> {
    let mut folder = root.to_path_buf();
    for part in relative.split('/').filter(|part| !part.is_empty()) {
        let Some(found) = name_on_disk(&folder, part) else {
            return Ok(());
        };
        if found != part {
            respell(&folder, &found, part)?;
        }
        folder.push(part);
    }
    Ok(())
}

#[cfg(test)]
pub(crate) fn does_the_disk_ignore_case(folder: &Path) -> bool {
    let probe = folder.join("Case-Probe");
    std::fs::write(&probe, "").expect("a probe");
    let is_ignored = folder.join("case-probe").exists();
    std::fs::remove_file(&probe).expect("the probe goes");
    is_ignored
}

#[cfg(test)]
pub(crate) fn does_the_disk_join_accents(folder: &Path) -> bool {
    let probe = folder.join("e\u{301}-probe");
    std::fs::write(&probe, "").expect("a probe");
    let is_joined = folder.join("\u{e9}-probe").exists();
    std::fs::remove_file(&probe).expect("the probe goes");
    is_joined
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch() -> std::path::PathBuf {
        let folder =
            std::env::temp_dir().join(format!("goodboy-spelling-{}", crate::util::uuid_v4()));
        std::fs::create_dir_all(folder.join("Docs")).expect("a folder");
        std::fs::write(folder.join("Docs/README.md"), "ledger").expect("a file");
        folder
    }

    #[test]
    fn a_path_reads_as_the_disk_spells_it() {
        let folder = scratch();
        let folded = match does_the_disk_ignore_case(&folder) {
            true => Some("Docs/README.md".to_string()),
            false => None,
        };

        assert!(is_spelled_so(&folder, "Docs/README.md"));
        assert!(!is_spelled_so(&folder, "docs/Readme.md"));
        assert_eq!(path_on_disk(&folder, "docs/Readme.md"), folded);
        assert_eq!(path_on_disk(&folder, "Docs/notes.md"), None);
        let _ = std::fs::remove_dir_all(&folder);
    }

    #[test]
    fn a_spelling_is_given_only_to_the_entry_that_is_there() {
        let folder = scratch();
        let is_folded = does_the_disk_ignore_case(&folder);

        give_spelling(&folder, "docs/Readme.md").expect("named");

        assert_eq!(is_spelled_so(&folder, "docs/Readme.md"), is_folded);
        assert_eq!(is_spelled_so(&folder, "Docs/README.md"), !is_folded);
        let _ = std::fs::remove_dir_all(&folder);
    }

    #[test]
    fn an_accent_written_apart_is_joined_in_the_name_the_disk_holds() {
        let folder = scratch();
        if !does_the_disk_join_accents(&folder) {
            return;
        }
        std::fs::create_dir(folder.join("Attivita\u{300}")).expect("a folder");
        std::fs::write(folder.join("Attivita\u{300}/Citta\u{300}.md"), "ledger").expect("a file");
        let joined = "Attivit\u{e0}/Citt\u{e0}.md";

        give_spelling(&folder, joined).expect("named");

        assert_eq!(path_on_disk(&folder, joined).as_deref(), Some(joined));
        let text = std::fs::read_to_string(folder.join(joined)).expect("the file");
        assert_eq!(text, "ledger");
        let names = std::fs::read_dir(folder.join("Attivit\u{e0}")).expect("the folder");
        assert_eq!(names.count(), 1);
        let _ = std::fs::remove_dir_all(&folder);
    }

    #[test]
    fn an_accent_written_apart_is_the_same_name_only_where_the_disk_says_so() {
        let folder = scratch();
        let is_joined = does_the_disk_join_accents(&folder);
        let is_folded = does_the_disk_ignore_case(&folder);
        std::fs::write(folder.join("Docs/Citta\u{300}.md"), "ledger").expect("a file");

        assert!(is_spelled_so(&folder, "Docs/Citta\u{300}.md"));
        assert_eq!(is_spelled_so(&folder, "Docs/Citt\u{e0}.md"), is_joined);
        assert!(!is_spelled_so(&folder, "Docs/CITT\u{c0}.md"));
        assert_eq!(
            path_on_disk(&folder, "Docs/CITT\u{c0}.md"),
            (is_joined && is_folded).then(|| "Docs/Citta\u{300}.md".to_string())
        );
        let _ = std::fs::remove_dir_all(&folder);
    }
}
