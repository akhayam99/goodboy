use super::config_files::CONFIG_FILES;
use crate::proc::git::Git;
use crate::util::disk_name::as_the_disk_reads;
use crate::util::scoped_path::nearest_real;
use std::collections::VecDeque;
use std::path::{Path, PathBuf};

const MAX_LOOKED_AT: usize = 2_000;

const COPIES: [&str; 2] = ["worktrees", "node_modules"];

const FOLDERS: [&str; 14] = [
    ".claude",
    ".codex",
    ".cursor",
    ".gemini",
    ".opencode",
    ".agents",
    ".github/copilot",
    ".github/hooks",
    ".github/workflows",
    ".github/actions",
    ".circleci",
    ".husky",
    ".githooks",
    ".lefthook",
];

const FILES: [&str; 10] = [
    ".gitlab-ci.yml",
    "azure-pipelines.yml",
    "bitbucket-pipelines.yml",
    "jenkinsfile",
    ".pre-commit-config.yaml",
    "lefthook.yml",
    "lefthook.yaml",
    ".lefthook.yml",
    ".lefthook.yaml",
    ".envrc",
];

const DROPPED_ENDS: [char; 2] = ['.', ' '];

fn as_windows_opens(relative: &str) -> String {
    let opened = |part: &str| {
        let name = part.split(':').next().unwrap_or(part);
        name.trim_end_matches(DROPPED_ENDS).to_string()
    };
    let parts: Vec<String> = relative.split('/').map(opened).collect();
    parts.join("/")
}

fn is_in_the_list(relative: &str, is_windows: bool) -> bool {
    let slashed = relative.replace('\\', "/");
    let opened = match is_windows {
        true => as_windows_opens(&slashed),
        false => slashed,
    };
    let whole = format!("/{}", as_the_disk_reads(&opened));
    let is_in_folder = FOLDERS.iter().any(|folder| {
        whole.contains(&format!("/{folder}/")) || whole.ends_with(&format!("/{folder}"))
    });
    let is_file = CONFIG_FILES
        .iter()
        .chain(FILES.iter())
        .any(|file| whole.ends_with(&format!("/{file}")));
    is_in_folder || is_file
}

fn git_text(root: &Path, args: &[&str]) -> Option<String> {
    let output = Git::new().cwd(root).args(args).output().ok()?;
    Some(String::from_utf8_lossy(&output.stdout).into_owned())
}

fn hook_folders(root: &Path) -> Option<Vec<PathBuf>> {
    let set = git_text(
        root,
        &[
            "config",
            "--show-scope",
            "--type=path",
            "--get-all",
            "core.hooksPath",
        ],
    )?;
    let own = git_text(root, &["rev-parse", "--git-common-dir"])?;
    let mut folders: Vec<PathBuf> = set
        .lines()
        .filter_map(|line| line.split_once('\t'))
        .filter(|(scope, _)| *scope != "command")
        .map(|(_, folder)| root.join(folder))
        .collect();
    folders.push(root.join(own.trim_end_matches(['\r', '\n'])).join("hooks"));
    Some(folders)
}

fn is_same_or_in(file: &Path, place: &Path) -> bool {
    let file = as_the_disk_reads(&file.to_string_lossy());
    let place = as_the_disk_reads(&place.to_string_lossy());
    file.strip_prefix(&place)
        .is_some_and(|rest| rest.is_empty() || rest.starts_with(std::path::MAIN_SEPARATOR))
}

fn is_reached_from(file: &Path, place: &Path) -> bool {
    let Some(real) = nearest_real(place) else {
        return false;
    };
    if is_same_or_in(file, &real) {
        return true;
    }
    let mut left = MAX_LOOKED_AT;
    let mut folders = VecDeque::from([real]);
    while let Some(folder) = folders.pop_front() {
        for entry in std::fs::read_dir(folder).into_iter().flatten().flatten() {
            if left == 0 {
                return false;
            }
            left -= 1;
            let Ok(kind) = entry.file_type() else {
                continue;
            };
            let path = entry.path();
            if kind.is_symlink() {
                if nearest_real(&path).is_some_and(|target| is_same_or_in(file, &target)) {
                    return true;
                }
                continue;
            }
            let is_copy = COPIES
                .iter()
                .any(|name| entry.file_name().eq_ignore_ascii_case(name));
            if kind.is_dir() && !is_copy {
                folders.push_back(path);
            }
        }
    }
    false
}

pub(crate) fn acts_by_itself(root: &Path, relative: &Path) -> bool {
    if is_in_the_list(&relative.to_string_lossy(), cfg!(windows)) {
        return true;
    }
    let Some(hooks) = hook_folders(root) else {
        return true;
    };
    let file = root.join(relative);
    let above = file
        .ancestors()
        .skip(1)
        .take_while(|folder| folder.starts_with(root));
    let listed = above.flat_map(|folder| {
        FOLDERS
            .iter()
            .chain(CONFIG_FILES.iter())
            .chain(FILES.iter())
            .map(|name| folder.join(name))
            .collect::<Vec<_>>()
    });
    hooks
        .into_iter()
        .chain(listed)
        .any(|place| is_reached_from(&file, &place))
}

#[cfg(test)]
mod tests {
    use super::is_in_the_list;

    #[test]
    fn the_settings_of_every_agent_the_hooks_and_the_pipelines_act_by_themselves() {
        for path in [
            ".claude/settings.json",
            ".claude/hooks/after.sh",
            ".Claude/Settings.json",
            "apps/api/.claude/settings.local.json",
            ".codex/config.toml",
            ".cursor/hooks.json",
            ".gemini/settings.json",
            ".opencode/plugin/a.ts",
            ".agents/skills/a/run.sh",
            ".mcp.json",
            "apps/api/.mcp.json",
            "opencode.json",
            ".github/copilot/settings.json",
            ".github/workflows/ci.yml",
            ".gitlab-ci.yml",
            "Jenkinsfile",
            ".husky/pre-commit",
            "lefthook.yml",
            ".envrc",
        ] {
            assert!(is_in_the_list(path, false), "{path}");
            assert!(is_in_the_list(path, true), "{path}");
        }
    }

    #[test]
    fn a_name_windows_opens_as_one_of_them_is_one_of_them_there() {
        for path in [
            ".mcp.json.",
            ".mcp.json ",
            ".mcp.json. .",
            r".claude \settings.json",
            ".envrc::$DATA",
            ".github/workflows./ci.yml",
            "apps/api/.husky::$INDEX_ALLOCATION/pre-commit",
        ] {
            assert!(is_in_the_list(path, true), "{path}");
            assert!(!is_in_the_list(path, false), "{path}");
        }
    }

    #[test]
    fn ordinary_code_does_not() {
        for path in [
            "package.json",
            "src/refund.ts",
            "scripts/build.sh",
            ".github/CODEOWNERS",
            "docs/claude/settings.json",
            "src/x.claude/a.ts",
            "my.mcp.json",
        ] {
            assert!(!is_in_the_list(path, false), "{path}");
            assert!(!is_in_the_list(path, true), "{path}");
        }
    }
}
