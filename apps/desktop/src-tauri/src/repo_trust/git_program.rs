use std::path::{Component, Path};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum GitUse {
    Look,
    Write,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct GitSetting {
    pub key: String,
    pub value: String,
}

struct KeyParts<'a> {
    section: &'a str,
    subsection: Option<&'a str>,
    name: &'a str,
}

const GIT_BOOLEANS: [&str; 9] = ["", "true", "false", "yes", "no", "on", "off", "1", "0"];

const GIT_LFS_VALUES: [(&str, &str); 5] = [
    ("clean", "git-lfs clean -- %f"),
    ("smudge", "git-lfs smudge -- %f"),
    ("smudge", "git-lfs smudge --skip -- %f"),
    ("process", "git-lfs filter-process"),
    ("process", "git-lfs filter-process --skip"),
];

const UNREAD_KEY: &str = "goodboy.unread";

const PLAIN_MERGE: &str = "git merge-file --marker-size=%L %A %O %B";

fn parts_of(key: &str) -> Option<KeyParts<'_>> {
    let (section, rest) = key.split_once('.')?;
    Some(match rest.rsplit_once('.') {
        Some((subsection, name)) => KeyParts {
            section,
            subsection: Some(subsection),
            name,
        },
        None => KeyParts {
            section,
            subsection: None,
            name: rest,
        },
    })
}

fn is_husky_folder(value: &str) -> bool {
    let path = Path::new(value);
    let is_inside = !value.starts_with('~')
        && !value.starts_with('%')
        && path
            .components()
            .all(|part| matches!(part, Component::Normal(_)));
    is_inside && (path.ends_with(".husky") || path.ends_with(".husky/_"))
}

fn is_git_lfs_value(name: &str, value: &str) -> bool {
    GIT_LFS_VALUES.contains(&(name, value))
}

fn is_shell_line(value: &str) -> bool {
    value.trim_start().starts_with('!')
}

pub(super) fn is_include(key: &str) -> bool {
    parts_of(key)
        .is_some_and(|key| matches!(key.section, "include" | "includeif") && key.name == "path")
}

impl GitSetting {
    pub(super) fn unread(text: &[u8]) -> Self {
        Self {
            key: UNREAD_KEY.to_string(),
            value: String::from_utf8_lossy(text).into_owned(),
        }
    }

    pub(super) fn runs_a_program(&self) -> bool {
        let Some(key) = parts_of(&self.key) else {
            return false;
        };
        let value = self.value.as_str();
        match (key.section, key.subsection, key.name) {
            ("core", None, "fsmonitor") => {
                !GIT_BOOLEANS.contains(&value.to_ascii_lowercase().as_str())
            }
            ("core", None, "hookspath") => !is_husky_folder(value),
            (
                "core",
                None,
                "sshcommand" | "pager" | "editor" | "askpass" | "gitproxy" | "alternaterefscommand",
            ) => true,
            ("sequence", None, "editor") => true,
            ("filter", Some("lfs"), "clean" | "smudge" | "process") => {
                !is_git_lfs_value(key.name, value)
            }
            ("filter", Some(_), "clean" | "smudge" | "process") => true,
            ("diff", None, "external") => true,
            ("diff", Some(_), "command" | "textconv") => true,
            ("merge", Some(_), "driver") => true,
            ("credential", _, "helper") => !value.is_empty(),
            ("gpg", _, "program" | "defaultkeycommand") => true,
            ("gc", None, "recentobjectshook") => true,
            ("alias", _, _) => is_shell_line(value),
            ("include" | "includeif", _, "path") => true,
            ("submodule", Some(_), "update") => is_shell_line(value),
            ("trailer", Some(_), "command" | "cmd") => true,
            ("remote", Some(_), "uploadpack" | "receivepack" | "vcs") => true,
            ("hook", Some(_), "command") => true,
            ("goodboy", None, "unread") => true,
            ("lfs", Some(owner), "path") => owner.starts_with("customtransfer."),
            ("lfs", Some(owner), "clean" | "smudge") => owner.starts_with("extension."),
            _ => false,
        }
    }

    pub(super) fn without_the_program(&self, git_use: GitUse) -> Vec<(String, String)> {
        let Some(key) = parts_of(&self.key) else {
            return Vec::new();
        };
        let same = |value: &str| vec![(self.key.clone(), value.to_string())];
        match (key.section, key.subsection, key.name) {
            ("core", _, "fsmonitor") => same("false"),
            ("core", _, "hookspath") => same("/dev/null"),
            ("core", _, "sshcommand") => same("ssh"),
            ("core", _, "pager") => same("cat"),
            ("core" | "sequence", _, "editor") => same("true"),
            ("core", _, "gitproxy") => {
                vec![("protocol.git.allow".to_string(), "never".to_string())]
            }
            ("core", _, "alternaterefscommand") => same("true"),
            ("filter", Some(name), _) => vec![
                (self.key.clone(), String::new()),
                (
                    format!("filter.{name}.required"),
                    (git_use == GitUse::Write).to_string(),
                ),
            ],
            ("diff", _, "textconv") => same("cat"),
            ("merge", _, _) => same(PLAIN_MERGE),
            ("gpg", Some("ssh"), "program") => same("ssh-keygen"),
            ("gpg", Some("x509"), "program") => same("gpgsm"),
            ("gpg", _, "program") => same("gpg"),
            ("gc", _, _) => vec![("gc.auto".to_string(), "0".to_string())],
            ("submodule", _, _) => same("checkout"),
            ("remote", _, "uploadpack") => same("git-upload-pack"),
            ("remote", _, "receivepack") => same("git-receive-pack"),
            ("remote", _, _) => same("none"),
            ("hook", Some(name), _) => {
                vec![(format!("hook.{name}.enabled"), "false".to_string())]
            }
            ("lfs", _, "path") => same("false"),
            ("lfs", _, _) => same("cat"),
            ("alias" | "include" | "includeif" | "goodboy", _, _) => Vec::new(),
            _ => same(""),
        }
    }
}
