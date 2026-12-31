use super::{copy_path_of, reservations_dir, reservations_under};
use crate::app_paths::data_dir_of_the_person;
use crate::history::fixtures::slug;
use std::path::PathBuf;

#[test]
fn copies_are_reserved_in_the_app_folder_and_never_in_tmp() {
    let made = copy_path_of(&slug("tmp-check")).unwrap();
    let below = made.strip_prefix(reservations_dir().unwrap()).unwrap();
    let copy = reservations_under(&data_dir_of_the_person().unwrap()).join(below);
    let tmp = std::env::temp_dir();
    for outside in [
        tmp.clone(),
        crate::util::native_path::canonicalize(&tmp).unwrap(),
        PathBuf::from("/tmp"),
        PathBuf::from("/private/tmp"),
    ] {
        assert!(!copy.starts_with(&outside), "{}", copy.display());
    }
    assert!(copy.starts_with(dirs::home_dir().unwrap().join(".goodboy")));
}
