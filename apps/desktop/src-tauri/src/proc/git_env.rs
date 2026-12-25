use std::process::Command;

const COUNT: &str = "GIT_CONFIG_COUNT";

fn count_of(command: &Command) -> usize {
    command
        .get_envs()
        .find(|(name, _)| *name == COUNT)
        .and_then(|(_, value)| value?.to_str()?.parse().ok())
        .unwrap_or(0)
}

pub(crate) fn append_git_config(command: &mut Command, entries: &[(String, String)]) {
    let first = count_of(command);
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
