use std::ffi::OsStr;
use std::process::Command;

const COUNT: &str = "GIT_CONFIG_COUNT";

fn count_in(value: Option<&OsStr>) -> usize {
    value
        .and_then(|value| value.to_str()?.parse().ok())
        .unwrap_or(0)
}

fn count_of(command: &Command, inherited: Option<&OsStr>) -> usize {
    let set_here = command.get_envs().find(|(name, _)| *name == COUNT);
    count_in(set_here.map_or(inherited, |(_, value)| value))
}

pub(crate) fn append_git_config(command: &mut Command, entries: &[(String, String)]) {
    let first = count_of(command, std::env::var_os(COUNT).as_deref());
    command.env(COUNT, (first + entries.len()).to_string());
    for (offset, (key, value)) in entries.iter().enumerate() {
        let index = first + offset;
        command.env(format!("GIT_CONFIG_KEY_{index}"), key);
        command.env(format!("GIT_CONFIG_VALUE_{index}"), value);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_list_a_person_set_for_the_app_is_kept_and_ours_comes_after_it() {
        let theirs = Some(OsStr::new("3"));
        let mut command = Command::new("true");
        assert_eq!(count_of(&command, theirs), 3);
        assert_eq!(count_of(&command, None), 0);
        assert_eq!(count_of(&command, Some(OsStr::new("many"))), 0);
        command.env(COUNT, "5");
        assert_eq!(count_of(&command, theirs), 5);
        command.env_remove(COUNT);
        assert_eq!(count_of(&command, theirs), 0);
    }

    #[test]
    fn a_second_set_never_replaces_the_first() {
        let pair = |key: &str| [(key.to_string(), "false".to_string())];
        let mut command = Command::new("true");
        append_git_config(&mut command, &pair("core.fsmonitor"));
        append_git_config(&mut command, &pair("remote.pushDefault"));
        let value_of = |name: &str| {
            command
                .get_envs()
                .find(|(key, _)| *key == name)
                .and_then(|(_, value)| value?.to_str().map(str::to_string))
        };
        assert_eq!(value_of("GIT_CONFIG_COUNT").as_deref(), Some("2"));
        assert_eq!(
            value_of("GIT_CONFIG_KEY_0").as_deref(),
            Some("core.fsmonitor")
        );
        assert_eq!(
            value_of("GIT_CONFIG_KEY_1").as_deref(),
            Some("remote.pushDefault")
        );
    }
}
