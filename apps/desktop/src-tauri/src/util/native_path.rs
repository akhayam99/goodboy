use std::path::{Component, Path, PathBuf};

pub(crate) fn simplified(path: PathBuf) -> PathBuf {
    if !cfg!(windows) {
        return path;
    }
    let Some(text) = path.to_str() else {
        return path;
    };
    if let Some(rest) = text.strip_prefix(r"\\?\UNC\") {
        return PathBuf::from(format!(r"\\{rest}"));
    }
    let Some(rest) = text.strip_prefix(r"\\?\") else {
        return path;
    };
    let bytes = rest.as_bytes();
    let is_disk = bytes.len() >= 2 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':';
    if !is_disk {
        return path;
    }
    PathBuf::from(rest)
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

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Place {
    BelowTheRoot,
    Disk(char),
    Elsewhere,
}

fn place_of(text: &str) -> Place {
    let text = text.replace('/', r"\");
    let named = text.strip_prefix(r"\\?\");
    let body = named.unwrap_or(&text);
    let mut chars = body.chars();
    let (letter, colon, separator) = (chars.next(), chars.next(), chars.next());
    if colon == Some(':') {
        return match (letter, separator) {
            (Some(letter), Some('\\')) if letter.is_ascii_alphabetic() => {
                Place::Disk(letter.to_ascii_uppercase())
            }
            _ => Place::Elsewhere,
        };
    }
    if named.is_some() || body.starts_with(r"\\") || body.starts_with(r"\??\") {
        return Place::Elsewhere;
    }
    Place::BelowTheRoot
}

fn leaves_the_disk(root: &str, path: &str) -> bool {
    match place_of(path) {
        Place::BelowTheRoot => false,
        Place::Elsewhere => true,
        Place::Disk(_) => place_of(path) != place_of(root),
    }
}

pub(crate) fn is_off_disk(root: &Path, path: &Path) -> bool {
    cfg!(windows) && leaves_the_disk(&root.to_string_lossy(), &path.to_string_lossy())
}

#[cfg(test)]
mod tests {
    use super::*;

    const ROOT: &str = r"C:\Users\Rowan Vale\ledger-core";

    #[test]
    fn a_path_that_names_a_host_or_a_device_leaves_the_disk() {
        let elsewhere = [
            r"\\harborline\share\logo.png",
            "//harborline/share/logo.png",
            r"/\harborline\share\logo.png",
            r"\/harborline/share/logo.png",
            r"\\?\UNC\harborline\share\logo.png",
            "//?/UNC/harborline/share/logo.png",
            r"\??\UNC\harborline\share\logo.png",
            r"\\.\pipe\goodboy",
            r"\\?\Volume{4c1b02c1}\logo.png",
        ];
        for path in elsewhere {
            assert!(leaves_the_disk(ROOT, path), "{path}");
        }
    }

    #[test]
    fn a_path_on_another_disk_or_without_its_folder_leaves_the_disk() {
        for path in [
            r"D:\logo.png",
            "d:/logo.png",
            r"\\?\D:\logo.png",
            "C:logo.png",
            "C:",
        ] {
            assert!(leaves_the_disk(ROOT, path), "{path}");
        }
    }

    #[test]
    fn a_path_of_the_same_disk_or_below_the_root_stays() {
        let here = [
            "docs/logo.png",
            r"docs\logo.png",
            "logo.png",
            r"\Users\Rowan Vale\ledger-core\logo.png",
            r"C:\Users\Rowan Vale\ledger-core\logo.png",
            "c:/users/rowan vale/ledger-core/logo.png",
            r"\\?\C:\Users\Rowan Vale\ledger-core\logo.png",
            "",
        ];
        for path in here {
            assert!(!leaves_the_disk(ROOT, path), "{path}");
        }
        assert!(!leaves_the_disk(
            &format!(r"\\?\{ROOT}"),
            r"c:\Users\logo.png"
        ));
    }

    #[cfg(unix)]
    #[test]
    fn a_unix_path_never_leaves_the_disk() {
        assert!(!is_off_disk(
            Path::new("/work"),
            Path::new("//work/logo.png")
        ));
    }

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
