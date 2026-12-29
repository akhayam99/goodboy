use std::path::Path;
use std::time::Instant;

pub(crate) enum FolderSize {
    Whole(u64),
    OutOfTime,
}

pub(crate) fn size_until(folder: &Path, until: Instant) -> FolderSize {
    let mut waiting = vec![folder.to_path_buf()];
    let mut total = 0_u64;
    while let Some(next) = waiting.pop() {
        for entry in std::fs::read_dir(next).into_iter().flatten().flatten() {
            if Instant::now() >= until {
                return FolderSize::OutOfTime;
            }
            let Ok(kind) = entry.file_type() else {
                continue;
            };
            if kind.is_symlink() {
                continue;
            }
            if kind.is_dir() {
                waiting.push(entry.path());
                continue;
            }
            let bytes = entry
                .metadata()
                .map(|meta| crate::worktree::allocated_bytes(&meta))
                .unwrap_or(0);
            total = total.saturating_add(bytes);
        }
    }
    FolderSize::Whole(total)
}

#[cfg(test)]
mod tests {
    use std::time::Duration;

    use super::*;

    fn scratch() -> std::path::PathBuf {
        let folder = std::env::temp_dir().join(format!("goodboy-size-{}", crate::util::uuid_v4()));
        std::fs::create_dir_all(folder.join("src").join("deep")).expect("folders");
        std::fs::write(folder.join("one"), vec![7_u8; 64 * 1024]).expect("a file");
        std::fs::write(
            folder.join("src").join("deep").join("two"),
            vec![7_u8; 64 * 1024],
        )
        .expect("a file");
        folder
    }

    #[test]
    fn every_file_under_the_folder_counts_once_and_a_link_is_not_followed() {
        let folder = scratch();
        let outside = scratch();
        #[cfg(unix)]
        std::os::unix::fs::symlink(&outside, folder.join("elsewhere")).expect("a link");
        #[cfg(windows)]
        crate::util::dir_link::junction(&outside, &folder.join("elsewhere")).expect("a link");

        let size = size_until(&folder, Instant::now() + Duration::from_secs(20));

        assert!(
            matches!(size, FolderSize::Whole(bytes) if (128 * 1024..192 * 1024).contains(&bytes))
        );
        for one in [folder, outside] {
            let _ = std::fs::remove_dir_all(one);
        }
    }

    #[test]
    fn a_walk_past_its_time_says_so_instead_of_a_smaller_number() {
        let folder = scratch();

        assert!(matches!(
            size_until(&folder, Instant::now()),
            FolderSize::OutOfTime
        ));
        let _ = std::fs::remove_dir_all(folder);
    }
}
