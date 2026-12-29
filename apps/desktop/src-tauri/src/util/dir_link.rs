use std::io;
use std::path::Path;

const ERROR_PRIVILEGE_NOT_HELD: i32 = 1314;

fn is_not_allowed(error: &io::Error) -> bool {
    error.raw_os_error() == Some(ERROR_PRIVILEGE_NOT_HELD)
}

pub(crate) fn link_dir(resolved: &Path, target: &Path, link: &Path) -> io::Result<()> {
    match std::os::windows::fs::symlink_dir(target, link) {
        Err(error) if is_not_allowed(&error) => junction(resolved, link),
        linked => linked,
    }
}

pub(crate) fn link_file(resolved: &Path, target: &Path, link: &Path) -> io::Result<()> {
    match std::os::windows::fs::symlink_file(target, link) {
        Err(error) if is_not_allowed(&error) => std::fs::copy(resolved, link).map(|_| ()),
        linked => linked,
    }
}

pub(crate) fn junction(target: &Path, link: &Path) -> io::Result<()> {
    let target = super::native_path::canonical(target)
        .ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "link target is missing"))?;
    lead_to(&target, link)
}

pub(crate) fn copy_link(from: &Path, to: &Path) -> io::Result<()> {
    use std::os::windows::fs::FileTypeExt;
    let target = std::fs::read_link(from)?;
    if std::fs::symlink_metadata(from)?
        .file_type()
        .is_symlink_file()
    {
        return std::os::windows::fs::symlink_file(target, to);
    }
    if target.is_relative() {
        return std::os::windows::fs::symlink_dir(target, to);
    }
    lead_to(&target, to)
}

fn lead_to(target: &Path, link: &Path) -> io::Result<()> {
    std::fs::create_dir(link)?;
    let linked = crate::proc::folder_link::turn_into_link(link, target);
    if linked.is_err() {
        crate::logging::note_failure("an empty folder stays", std::fs::remove_dir(link));
    }
    linked
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use super::*;

    struct Scratch(PathBuf);

    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    fn scratch(tag: &str) -> Scratch {
        let root = std::env::temp_dir().join(format!(
            "goodboy-dir-link-{tag}-{:08x}",
            rand::random::<u32>()
        ));
        std::fs::create_dir_all(&root).expect("scratch");
        Scratch(root)
    }

    #[test]
    fn a_copied_junction_leads_where_the_first_one_led_even_when_that_is_gone() {
        let root = scratch("copied");
        let target = root.0.join("store").join("ledger-core");
        std::fs::create_dir_all(&target).unwrap();
        let first = root.0.join("first");
        junction(&target, &first).expect("a junction");

        let second = root.0.join("second");
        copy_link(&first, &second).expect("a copy of it");
        std::fs::write(target.join("index.js"), "1").unwrap();
        assert!(second.join("index.js").is_file());

        std::fs::remove_dir_all(&target).unwrap();
        let third = root.0.join("third");
        copy_link(&second, &third).expect("a copy with no target");
        std::fs::create_dir_all(&target).unwrap();
        std::fs::write(target.join("index.js"), "2").unwrap();
        assert_eq!(
            std::fs::read_to_string(third.join("index.js")).unwrap(),
            "2"
        );
    }

    #[test]
    fn a_junction_reaches_its_target_and_removing_it_keeps_the_target() {
        let root = scratch("junction");
        let target = root.0.join("node_modules store").join("acme pkg");
        std::fs::create_dir_all(&target).unwrap();
        std::fs::write(target.join("index.js"), "module.exports = 1").unwrap();
        let copy = root.0.join("copy & co");
        std::fs::create_dir_all(&copy).unwrap();
        let link = copy.join("acme pkg");

        junction(&target, &link).expect("junction without developer mode");

        assert_eq!(
            std::fs::read_to_string(link.join("index.js")).unwrap(),
            "module.exports = 1"
        );
        std::fs::remove_dir_all(&copy).expect("remove the copy");
        assert!(target.join("index.js").is_file(), "target survives");
    }

    #[test]
    fn a_junction_takes_any_name_a_folder_can_have() {
        let root = scratch("names");
        let target = root.0.join("100%PATH% & ^caffè (1)!");
        std::fs::create_dir_all(&target).unwrap();
        std::fs::write(target.join("a.txt"), "a").unwrap();
        let link = root.0.join("50%TEMP% & 'più'");

        junction(&target, &link).expect("junction");

        assert_eq!(std::fs::read_to_string(link.join("a.txt")).unwrap(), "a");
        assert!(std::fs::symlink_metadata(&link)
            .unwrap()
            .file_type()
            .is_symlink());
    }

    #[test]
    fn a_junction_never_takes_the_place_of_a_folder_that_is_there() {
        let root = scratch("taken");
        let target = root.0.join("store");
        let link = root.0.join("kept");
        std::fs::create_dir_all(&target).unwrap();
        std::fs::create_dir_all(&link).unwrap();
        std::fs::write(link.join("mine.txt"), "mine").unwrap();

        let error = junction(&target, &link).unwrap_err();

        assert_eq!(error.kind(), io::ErrorKind::AlreadyExists);
        assert_eq!(
            std::fs::read_to_string(link.join("mine.txt")).unwrap(),
            "mine"
        );
    }

    #[test]
    fn a_junction_leads_to_a_folder_whose_name_windows_would_change() {
        let root = scratch("odd-names");
        let whole = std::fs::canonicalize(&root.0).unwrap();
        for name in ["aux", "ends in a dot."] {
            let target = whole.join(name);
            std::fs::create_dir_all(&target).unwrap();
            std::fs::write(target.join("a.txt"), name).unwrap();
            let link = root.0.join(format!("link {}", name.len()));

            junction(&target, &link).expect("junction");

            assert_eq!(std::fs::read_to_string(link.join("a.txt")).unwrap(), name);
            std::fs::remove_dir(&link).unwrap();
            std::fs::remove_dir_all(&target).unwrap();
        }
    }

    #[test]
    fn a_junction_to_another_computer_is_an_error_and_not_a_dead_link() {
        let root = scratch("share");
        let target = root.0.join("store");
        std::fs::create_dir_all(&target).unwrap();
        let there = target.to_str().unwrap().replacen(':', "$", 1);
        let share = PathBuf::from(format!(r"\\localhost\{there}"));
        assert!(share.is_dir(), "the runner shares its own disk");
        let link = root.0.join("link");

        let error = junction(&share, &link).unwrap_err();

        assert_eq!(error.kind(), io::ErrorKind::InvalidInput);
        assert!(std::fs::symlink_metadata(&link).is_err());
    }

    #[test]
    fn a_junction_to_a_missing_folder_leaves_nothing_behind() {
        let root = scratch("missing");
        let link = root.0.join("link");

        assert!(junction(&root.0.join("gone"), &link).is_err());

        assert!(std::fs::symlink_metadata(&link).is_err());
    }

    #[test]
    fn link_dir_makes_a_working_directory_link() {
        let root = scratch("link-dir");
        let target = root.0.join("store");
        std::fs::create_dir_all(&target).unwrap();
        std::fs::write(target.join("a.txt"), "a").unwrap();
        let link = root.0.join("linked");

        link_dir(&target, &target, &link).expect("symlink or junction");

        assert_eq!(std::fs::read_to_string(link.join("a.txt")).unwrap(), "a");
    }
}
