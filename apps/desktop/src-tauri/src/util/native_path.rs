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
    canonicalize(path).ok()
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

pub(crate) fn names_another_computer(path: &Path) -> bool {
    cfg!(windows) && place_of(&path.to_string_lossy()) == Place::Elsewhere
}

pub(crate) fn canonicalize(path: impl AsRef<Path>) -> std::io::Result<PathBuf> {
    let path = path.as_ref();
    if names_another_computer(path) {
        return Err(std::io::ErrorKind::Unsupported.into());
    }
    std::fs::canonicalize(path).map(simplified)
}

fn is_on_a_drive(text: &str) -> bool {
    let bytes = text.as_bytes();
    bytes.len() >= 3
        && bytes[0].is_ascii_alphabetic()
        && bytes[1] == b':'
        && matches!(bytes[2], b'/' | b'\\')
}

pub(crate) fn from_git(text: &str) -> String {
    match is_on_a_drive(text) {
        true => text.replace('/', r"\"),
        false => text.to_string(),
    }
}

pub(crate) fn with_slashes(text: &str) -> String {
    match is_on_a_drive(text) {
        true => text.replace('\\', "/"),
        false => text.to_string(),
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum FolderRefusal {
    Wsl,
    Network,
}

fn refusal_in(text: &str) -> Option<FolderRefusal> {
    let text = text.replace('/', r"\");
    let named = text
        .strip_prefix(r"\\?\UNC\")
        .or_else(|| text.strip_prefix(r"\\"))?;
    let host = named.split('\\').next().unwrap_or_default();
    if host.is_empty() || host == "?" || host == "." {
        return None;
    }
    let is_wsl = ["wsl$", "wsl.localhost"]
        .iter()
        .any(|known| host.eq_ignore_ascii_case(known));
    match is_wsl {
        true => Some(FolderRefusal::Wsl),
        false => Some(FolderRefusal::Network),
    }
}

pub(crate) fn refusal_of(path: &Path) -> Option<FolderRefusal> {
    if !cfg!(windows) {
        return None;
    }
    refusal_in(&path.to_string_lossy()).or_else(|| {
        let real = canonicalize(path).ok()?;
        refusal_in(&real.to_string_lossy())
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_path_git_gives_is_spelled_the_way_the_system_does() {
        assert_eq!(
            from_git("C:/Users/Rowan Vale/ledger-core"),
            r"C:\Users\Rowan Vale\ledger-core"
        );
        assert_eq!(from_git("c:/"), r"c:\");
        for as_it_is in ["/work/ledger-core", "src/a.ts", "C:", "//work/a", ""] {
            assert_eq!(from_git(as_it_is), as_it_is);
        }
        assert_eq!(from_git(r"/work/odd\name"), r"/work/odd\name");
    }

    #[test]
    fn a_path_for_a_rule_has_forward_slashes() {
        assert_eq!(
            with_slashes(r"C:\Users\Rowan Vale\.ssh"),
            "C:/Users/Rowan Vale/.ssh"
        );
        assert_eq!(with_slashes(r"/work/odd\name"), r"/work/odd\name");
    }

    #[test]
    fn a_folder_of_wsl_or_of_the_network_is_told_apart() {
        for wsl in [
            r"\\wsl$\Ubuntu\home\rowan",
            r"\\WSL.localhost\Ubuntu\home\rowan",
            "//wsl.localhost/Ubuntu/home/rowan",
            r"\\?\UNC\wsl.localhost\Ubuntu\home",
        ] {
            assert_eq!(refusal_in(wsl), Some(FolderRefusal::Wsl), "{wsl}");
        }
        for network in [
            r"\\harborline\share\ledger-core",
            "//harborline/share",
            r"\\?\UNC\harborline\share\ledger-core",
        ] {
            assert_eq!(
                refusal_in(network),
                Some(FolderRefusal::Network),
                "{network}"
            );
        }
        for here in [
            r"C:\work\ledger-core",
            r"\\?\C:\work\ledger-core",
            r"C:\work\wsl$\ledger-core",
            "/work/ledger-core",
        ] {
            assert_eq!(refusal_in(here), None, "{here}");
        }
    }

    #[cfg(unix)]
    #[test]
    fn no_unix_folder_is_refused() {
        assert_eq!(refusal_of(Path::new("//wsl.localhost/work")), None);
    }

    #[test]
    fn a_folder_without_a_real_place_still_answers() {
        let gone = std::env::temp_dir().join("goodboy-gone-ledger-core");
        assert!(canonicalize(&gone).is_err());
        assert_eq!(refusal_of(&gone), None);
    }

    #[cfg(windows)]
    #[test]
    fn another_computer_is_never_asked_for_a_path() {
        for path in [
            r"\\harborline.invalid\share\a",
            "//harborline.invalid/share/a",
            r"\\?\UNC\harborline.invalid\share",
        ] {
            let error = canonicalize(path).unwrap_err();
            assert_eq!(error.kind(), std::io::ErrorKind::Unsupported, "{path}");
        }
    }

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
