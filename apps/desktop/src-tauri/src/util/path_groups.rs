const MAX_PATHS_BYTES: usize = 16 * 1024;
const BETWEEN_PATHS: usize = 3;

pub(crate) fn path_groups<Name: AsRef<str>>(paths: &[Name]) -> Vec<Vec<&str>> {
    let mut groups: Vec<Vec<&str>> = Vec::new();
    let mut room = 0;
    for path in paths.iter().map(AsRef::as_ref) {
        if groups.is_empty() || path.len() > room {
            groups.push(Vec::new());
            room = MAX_PATHS_BYTES;
        }
        room = room.saturating_sub(path.len() + BETWEEN_PATHS);
        if let Some(group) = groups.last_mut() {
            group.push(path);
        }
    }
    groups
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_path_is_in_one_group_and_no_group_passes_the_limit_of_a_command_line() {
        let paths: Vec<String> = (0..2_000)
            .map(|index| format!("src/ledger/entries/{index}.ts"))
            .collect();

        let groups = path_groups(&paths);

        assert!(groups.len() > 1);
        assert_eq!(groups.concat(), paths);
        for group in &groups {
            let length: usize = group.iter().map(|path| path.len() + BETWEEN_PATHS).sum();
            assert!(length <= MAX_PATHS_BYTES + BETWEEN_PATHS, "{length}");
        }
    }

    #[test]
    fn a_path_longer_than_a_group_still_goes_in() {
        let long = "a".repeat(MAX_PATHS_BYTES + 1);

        assert_eq!(
            path_groups(&["b", &long, "c"]),
            [vec!["b"], vec![long.as_str()], vec!["c"]]
        );
        assert!(path_groups::<&str>(&[]).is_empty());
    }
}
