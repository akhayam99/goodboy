use super::config_files::CONFIG_FILES;
use crate::proc::git::Git;
use std::path::Path;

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

fn is_in_the_list(relative: &str) -> bool {
    let whole = format!("/{}", relative.replace('\\', "/").to_ascii_lowercase());
    let is_in_folder = FOLDERS.iter().any(|folder| {
        whole.contains(&format!("/{folder}/")) || whole.ends_with(&format!("/{folder}"))
    });
    let is_file = CONFIG_FILES
        .iter()
        .chain(FILES.iter())
        .any(|file| whole.ends_with(&format!("/{file}")));
    is_in_folder || is_file
}

fn is_git_hook(root: &Path, relative: &Path) -> bool {
    let Ok(output) = Git::new()
        .cwd(root)
        .args([
            "config",
            "--show-scope",
            "--type=path",
            "--get-all",
            "core.hooksPath",
        ])
        .output()
    else {
        return true;
    };
    String::from_utf8_lossy(&output.stdout)
        .lines()
        .filter_map(|line| line.split_once('\t'))
        .filter(|(scope, _)| *scope != "command")
        .filter_map(|(_, folder)| std::fs::canonicalize(root.join(folder)).ok())
        .any(|hooks| root.join(relative).starts_with(hooks))
}

pub(crate) fn acts_by_itself(root: &Path, relative: &Path) -> bool {
    is_in_the_list(&relative.to_string_lossy()) || is_git_hook(root, relative)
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
            assert!(is_in_the_list(path), "{path}");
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
            assert!(!is_in_the_list(path), "{path}");
        }
    }
}
