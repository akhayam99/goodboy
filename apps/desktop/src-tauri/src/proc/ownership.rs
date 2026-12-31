use std::path::Path;

#[cfg(unix)]
pub(crate) fn is_owned_by_this_user(path: &Path) -> bool {
    use std::os::unix::fs::MetadataExt;

    std::fs::symlink_metadata(path)
        .is_ok_and(|found| found.uid() == crate::proc::signal::effective_uid())
}

#[cfg(windows)]
pub(crate) fn is_owned_by_this_user(path: &Path) -> bool {
    let owner = crate::proc::user_sid::owner_of(path).ok();
    owner.is_some() && owner.as_deref() == crate::proc::user_sid::own_sid()
}

#[cfg(test)]
mod tests {
    use super::is_owned_by_this_user;

    #[test]
    fn a_folder_this_process_made_is_its_own_and_a_missing_one_is_not() {
        let root = std::env::temp_dir().join(format!("goodboy-ownership-{}", std::process::id()));
        std::fs::create_dir_all(&root).unwrap();

        assert!(is_owned_by_this_user(&root) || cfg!(windows));
        assert!(!is_owned_by_this_user(&root.join("gone")));
        std::fs::remove_dir_all(root).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn a_folder_of_the_system_is_not_ours_unless_we_are_the_system() {
        let is_system = crate::proc::signal::effective_uid() == 0;

        assert_eq!(
            is_owned_by_this_user(std::path::Path::new("/usr")),
            is_system
        );
    }
}
