use std::path::{Component, Path, PathBuf};

fn without_verbatim(text: &str) -> Option<String> {
    if let Some(rest) = text.strip_prefix(r"\\?\UNC\") {
        return Some(format!(r"\\{rest}"));
    }
    let rest = text.strip_prefix(r"\\?\")?;
    let bytes = rest.as_bytes();
    let is_disk = bytes.len() >= 2 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':';
    is_disk.then(|| rest.to_string())
}

pub(crate) fn simplified(path: PathBuf) -> PathBuf {
    if !cfg!(windows) {
        return path;
    }
    match path.to_str().and_then(without_verbatim) {
        Some(plain) => PathBuf::from(plain),
        None => path,
    }
}

pub(crate) fn text_key(path: &str, is_windows: bool) -> String {
    if !is_windows {
        return path.to_string();
    }
    let text = without_verbatim(path)
        .unwrap_or_else(|| path.to_string())
        .replace('/', r"\");
    let parts: Vec<&str> = text
        .split('\\')
        .filter(|part| !part.is_empty() && *part != ".")
        .collect();
    let is_device = text.starts_with(r"\\?\") || text.starts_with(r"\\.\");
    if is_device || parts.is_empty() || parts.contains(&"..") {
        return path.to_string();
    }
    let lead = match (text.starts_with(r"\\"), text.starts_with('\\')) {
        (true, _) => r"\\",
        (_, true) => r"\",
        _ => "",
    };
    let is_drive_root = parts.len() == 1 && parts[0].ends_with(':') && text.ends_with('\\');
    let tail = match is_drive_root {
        true => r"\",
        false => "",
    };
    format!("{lead}{}{tail}", parts.join(r"\")).to_ascii_lowercase()
}

pub(crate) fn text_inside(path: &str, root: &str, is_windows: bool) -> Option<String> {
    let separator = match is_windows {
        true => '\\',
        false => '/',
    };
    let root = text_key(root, is_windows);
    let root = match is_windows {
        true => root.trim_end_matches(separator),
        false => root.as_str(),
    };
    if root.is_empty() {
        return None;
    }
    text_key(path, is_windows)
        .strip_prefix(root)?
        .strip_prefix(separator)
        .map(str::to_string)
}

pub(crate) fn canonical(path: &Path) -> Option<PathBuf> {
    std::fs::canonicalize(path).ok().map(simplified)
}

fn component_key(component: Component<'_>) -> String {
    let text = component.as_os_str().to_string_lossy();
    if cfg!(windows) {
        return text.to_lowercase();
    }
    text.into_owned()
}

fn keys(path: &Path) -> Vec<String> {
    simplified(path.to_path_buf())
        .components()
        .filter(|component| !matches!(component, Component::CurDir))
        .map(component_key)
        .collect()
}

pub(crate) fn compare_key(path: &Path) -> String {
    if !cfg!(windows) {
        return path.to_string_lossy().into_owned();
    }
    keys(path).join("\\")
}

pub(crate) fn same(left: &Path, right: &Path) -> bool {
    if !cfg!(windows) {
        return left == right;
    }
    keys(left) == keys(right)
}

pub(crate) fn is_inside(path: &Path, root: &Path) -> bool {
    if !cfg!(windows) {
        return path.starts_with(root);
    }
    let path = keys(path);
    let root = keys(root);
    path.len() >= root.len() && path[..root.len()] == root[..]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(unix)]
    #[test]
    fn unix_paths_compare_exactly_as_before() {
        let cases = [
            ("/repo/a", "/repo/a"),
            ("/repo/a", "/repo/A"),
            ("/repo/a/", "/repo/a"),
            ("/repo//a", "/repo/a"),
            ("/repo/./a", "/repo/a"),
            ("/repo/ab", "/repo/a"),
        ];
        for (left, right) in cases {
            let (left, right) = (Path::new(left), Path::new(right));
            assert_eq!(same(left, right), left == right, "{left:?} {right:?}");
            assert_eq!(
                is_inside(left, right),
                left.starts_with(right),
                "{left:?} {right:?}"
            );
        }
        assert_eq!(compare_key(Path::new("/Repo/A")), "/Repo/A");
        assert_eq!(
            simplified(PathBuf::from(r"\\?\C:\x")),
            PathBuf::from(r"\\?\C:\x")
        );
    }

    #[test]
    fn one_windows_place_has_one_key_whatever_its_spelling() {
        let key = text_key(r"C:\work\ledger-core\a.ts", true);
        for same in [
            "C:/work/ledger-core/a.ts",
            r"c:\WORK\Ledger-Core\A.TS",
            r"\\?\C:\work\ledger-core\a.ts",
            r"C:\work\.\ledger-core\\a.ts",
        ] {
            assert_eq!(text_key(same, true), key, "{same}");
        }
        for other in [
            r"C:\work\ledger-core-2\a.ts",
            r"C:\work\ledger-core\..\ledger-core\a.ts",
            r"C:\work\ledger-core\a.ts.",
            r"C:\work\ledger-core\a.ts:note",
            r"D:\work\ledger-core\a.ts",
            r"\work\ledger-core\a.ts",
            r"\\?\Volume{1}\work\ledger-core\a.ts",
        ] {
            assert_ne!(text_key(other, true), key, "{other}");
        }
        assert_ne!(text_key("C:", true), text_key(r"C:\", true));
        assert_ne!(
            text_key(r"\\harborline\share", true),
            text_key(r"\harborline\share", true)
        );
        assert_ne!(text_key("\u{212a}.txt", true), text_key("k.txt", true));
    }

    #[test]
    fn a_windows_path_is_inside_its_folder_and_never_inside_a_neighbour() {
        let root = r"C:\work\ledger-core";
        for path in [
            r"C:\work\ledger-core\src\a.ts",
            "c:/work/LEDGER-CORE/src/a.ts",
            r"\\?\C:\work\ledger-core\src\a.ts",
        ] {
            assert_eq!(
                text_inside(path, root, true).as_deref(),
                Some(r"src\a.ts"),
                "{path}"
            );
        }
        for path in [
            r"C:\work\ledger-core-2\src\a.ts",
            r"C:\work\ledger-core",
            r"src\a.ts",
        ] {
            assert_eq!(text_inside(path, root, true), None, "{path}");
        }
        assert_eq!(
            text_inside(r"C:\a.ts", r"C:\", true).as_deref(),
            Some("a.ts")
        );
        assert_eq!(text_inside(r"C:\a.ts", "", true), None);
    }

    #[test]
    fn a_path_of_another_system_keeps_every_letter() {
        for path in ["/Work/A.ts", "/work//a.ts", "/work/./a.ts", r"/work/a\b.ts"] {
            assert_eq!(text_key(path, false), path);
        }
        assert_eq!(
            text_inside("/work/ledger-core/src/a.ts", "/work/ledger-core", false).as_deref(),
            Some("src/a.ts")
        );
        for path in ["/work/ledger-core-2/a.ts", "/WORK/ledger-core/a.ts"] {
            assert_eq!(text_inside(path, "/work/ledger-core", false), None);
        }
    }

    #[cfg(windows)]
    #[test]
    fn windows_paths_compare_without_case_or_separator_or_verbatim_prefix() {
        assert!(same(
            Path::new(r"C:\Users\Acme\Repo"),
            Path::new("c:/users/acme/repo")
        ));
        assert!(same(
            Path::new(r"\\?\C:\Users\Acme\Repo"),
            Path::new(r"C:\Users\Acme\Repo\")
        ));
        assert!(!same(
            Path::new(r"C:\Users\Acme\Repo"),
            Path::new(r"C:\Users\Acme\Repo2")
        ));
        assert!(is_inside(
            Path::new(r"C:\Users\Acme\Repo\.goodboy\worktrees\x"),
            Path::new("c:/users/acme/repo")
        ));
        assert!(!is_inside(
            Path::new(r"C:\Users\Acme\Repository"),
            Path::new(r"C:\Users\Acme\Repo")
        ));
        assert_eq!(
            simplified(PathBuf::from(r"\\?\C:\Users\Acme")),
            PathBuf::from(r"C:\Users\Acme")
        );
        assert_eq!(
            simplified(PathBuf::from(r"\\?\UNC\harborline\share\repo")),
            PathBuf::from(r"\\harborline\share\repo")
        );
        assert_eq!(
            compare_key(Path::new(r"C:\Users\Acme\Repo")),
            compare_key(Path::new("c:/users/acme/repo/"))
        );
    }

    #[cfg(windows)]
    #[test]
    fn a_canonical_windows_path_has_no_verbatim_prefix() {
        let dir = std::env::temp_dir();
        let resolved = canonical(&dir).expect("temp dir resolves");
        assert!(!resolved.to_string_lossy().starts_with(r"\\?\"));
        assert!(same(&resolved, &std::fs::canonicalize(&dir).unwrap()));
    }
}
