use super::*;
use crate::worktree::places::present_place;

#[test]
fn a_folder_that_lost_its_mark_asks_to_be_chosen_again() {
    let disk = Disk::new("mark");
    disk.choose();
    let folder = disk.create("ak/totals").unwrap();
    std::fs::remove_file(disk.place.join(PLACE_MARK)).unwrap();

    let refused = disk.create("ak/next").unwrap_err().to_string();

    assert!(refused.contains("choose the folder for worktrees again"));
    assert!(refused.contains(&*disk.place.to_string_lossy()));
    let said = present_place();
    assert!(!said.is_there);
    assert!(said.has_lost_mark);
    assert!(matches!(
        disk.inspect(&folder),
        WorktreeInspection::Registered { .. }
    ));

    prepare_place(&disk.place, None).unwrap();

    let next = disk.create("ak/next").unwrap();
    assert!(next.starts_with(&disk.place));
    assert!(!present_place().has_lost_mark);
}

#[test]
fn a_disk_that_is_away_still_asks_for_the_disk() {
    let disk = Disk::new("mark-away");
    disk.choose();
    disk.take_away();

    let refused = disk.create("ak/next").unwrap_err().to_string();

    assert!(refused.contains("connect its disk"));
    let said = present_place();
    assert!(!said.is_there);
    assert!(!said.has_lost_mark);

    std::fs::create_dir_all(&disk.place).unwrap();
    assert!(!present_place().has_lost_mark);
    let refused = disk.create("ak/next").unwrap_err().to_string();
    assert!(refused.contains("connect its disk"));
}
