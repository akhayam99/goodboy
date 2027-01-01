use std::fs::{File, Metadata};
use std::path::{Component, Path, PathBuf};

#[derive(Debug, thiserror::Error)]
pub(crate) enum ScopedPathError {
    #[error("path escapes the selected root")]
    Escapes,
    #[error("path is unavailable")]
    Unavailable,
    #[error("scoped reads are unavailable on this platform")]
    #[cfg_attr(any(unix, windows), allow(dead_code))]
    Unsupported,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct FolderMark {
    #[cfg(unix)]
    device: u64,
    #[cfg(unix)]
    node: u64,
}

impl FolderMark {
    #[cfg(unix)]
    pub(crate) fn of(meta: &Metadata) -> Option<Self> {
        use std::os::unix::fs::MetadataExt;
        meta.is_dir().then(|| Self {
            device: meta.dev(),
            node: meta.ino(),
        })
    }

    #[cfg(not(unix))]
    pub(crate) fn of(meta: &Metadata) -> Option<Self> {
        meta.is_dir().then_some(Self {})
    }
}

fn has_parent_component(path: &Path) -> bool {
    path.components().any(|part| part == Component::ParentDir)
}

fn canonical_pair(root: &Path, path: &Path) -> Result<(PathBuf, PathBuf), ScopedPathError> {
    if !root.is_absolute() || has_parent_component(root) || has_parent_component(path) {
        return Err(ScopedPathError::Escapes);
    }
    if super::native_path::is_off_disk(root, path) {
        return Err(ScopedPathError::Escapes);
    }
    let canonical_root =
        crate::util::native_path::canonicalize(root).map_err(|_| ScopedPathError::Unavailable)?;
    let canonical_path = crate::util::native_path::canonicalize(root.join(path))
        .map_err(|_| ScopedPathError::Unavailable)?;
    if !canonical_path.starts_with(&canonical_root) {
        return Err(ScopedPathError::Escapes);
    }
    Ok((canonical_root, canonical_path))
}

pub(crate) fn nearest_real(path: &Path) -> Option<PathBuf> {
    let mut left = path.to_path_buf();
    let mut below: Vec<std::ffi::OsString> = Vec::new();
    loop {
        if std::fs::symlink_metadata(&left).is_ok() {
            let mut real = crate::util::native_path::canonicalize(&left).ok()?;
            real.extend(below.iter().rev());
            return Some(real);
        }
        below.push(left.file_name()?.to_os_string());
        left = left.parent()?.to_path_buf();
    }
}

pub(crate) fn resolve_within(root: &Path, path: &Path) -> Result<PathBuf, ScopedPathError> {
    canonical_pair(root, path).map(|(_, canonical_path)| canonical_path)
}

pub(crate) fn open_within(root: &Path, path: &Path) -> Result<File, ScopedPathError> {
    let (canonical_root, canonical_path) = canonical_pair(root, path)?;
    let relative = canonical_path
        .strip_prefix(&canonical_root)
        .map_err(|_| ScopedPathError::Escapes)?;
    open_confined(&canonical_root, relative)
}

pub(crate) fn open_file_within(root: &Path, path: &Path) -> Result<File, ScopedPathError> {
    match open_within(root, path) {
        Err(ScopedPathError::Unsupported) => {
            let resolved = resolve_within(root, path)?;
            File::open(resolved).map_err(|_| ScopedPathError::Unavailable)
        }
        other => other,
    }
}

#[cfg(unix)]
fn open_root(root: &Path) -> Result<File, ScopedPathError> {
    use std::os::unix::fs::OpenOptionsExt;

    std::fs::OpenOptions::new()
        .read(true)
        .custom_flags(libc::O_DIRECTORY | libc::O_NOFOLLOW)
        .open(root)
        .map_err(|_| ScopedPathError::Unavailable)
}

#[cfg(unix)]
pub(crate) fn open_relative(root: &Path, relative: &Path) -> Result<File, ScopedPathError> {
    open_below(open_root(root)?, relative)
}

#[cfg(unix)]
pub(crate) fn open_marked(
    root: &Path,
    mark: FolderMark,
    relative: &Path,
) -> Result<File, ScopedPathError> {
    let root = open_root(root)?;
    let meta = root.metadata().map_err(|_| ScopedPathError::Unavailable)?;
    if FolderMark::of(&meta) != Some(mark) {
        return Err(ScopedPathError::Escapes);
    }
    open_below(root, relative)
}

#[cfg(not(unix))]
pub(crate) fn open_marked(
    root: &Path,
    mark: FolderMark,
    relative: &Path,
) -> Result<File, ScopedPathError> {
    let meta = std::fs::symlink_metadata(root).map_err(|_| ScopedPathError::Unavailable)?;
    if FolderMark::of(&meta) != Some(mark) {
        return Err(ScopedPathError::Escapes);
    }
    open_confined(root, relative)
}

#[cfg(unix)]
fn open_below(root: File, relative: &Path) -> Result<File, ScopedPathError> {
    use std::ffi::CString;
    use std::os::fd::{AsRawFd, FromRawFd};
    use std::os::unix::ffi::OsStrExt;

    let mut file = root;
    let mut parts = relative.components().peekable();
    while let Some(part) = parts.next() {
        let Component::Normal(name) = part else {
            return Err(ScopedPathError::Escapes);
        };
        let name = CString::new(name.as_bytes()).map_err(|_| ScopedPathError::Escapes)?;
        let directory_flag = match parts.peek() {
            Some(_) => libc::O_DIRECTORY,
            None => 0,
        };
        let fd = unsafe {
            libc::openat(
                file.as_raw_fd(),
                name.as_ptr(),
                libc::O_RDONLY
                    | libc::O_CLOEXEC
                    | libc::O_NOFOLLOW
                    | libc::O_NONBLOCK
                    | directory_flag,
            )
        };
        if fd < 0 {
            return Err(ScopedPathError::Unavailable);
        }
        file = unsafe { File::from_raw_fd(fd) };
    }
    Ok(file)
}

#[cfg(unix)]
pub(crate) fn open_confined(root: &Path, relative: &Path) -> Result<File, ScopedPathError> {
    open_relative(root, relative)
}

#[cfg(windows)]
pub(crate) fn open_confined(root: &Path, relative: &Path) -> Result<File, ScopedPathError> {
    if relative
        .components()
        .any(|part| !matches!(part, Component::Normal(_)))
    {
        return Err(ScopedPathError::Escapes);
    }
    let expected = root.join(relative);
    let file = File::open(&expected).map_err(|_| ScopedPathError::Unavailable)?;
    let opened = crate::proc::final_path::of_handle(&file).ok_or(ScopedPathError::Unavailable)?;
    if without_verbatim_disk(opened) != without_verbatim_disk(expected) {
        return Err(ScopedPathError::Escapes);
    }
    Ok(file)
}

#[cfg(not(any(unix, windows)))]
pub(crate) fn open_confined(_root: &Path, _relative: &Path) -> Result<File, ScopedPathError> {
    Err(ScopedPathError::Unsupported)
}

#[cfg(windows)]
pub(crate) fn without_verbatim_disk(path: PathBuf) -> PathBuf {
    super::native_path::simplified(path)
}

#[cfg(test)]
mod tests {
    use super::{resolve_within, ScopedPathError};
    use std::fs;
    use std::path::PathBuf;

    struct Fixture(PathBuf);

    impl Fixture {
        fn new() -> Self {
            let root =
                std::env::temp_dir().join(format!("goodboy-scoped-path-{}", rand::random::<u64>()));
            fs::create_dir_all(root.join("out")).unwrap();
            fs::write(root.join("out/file.txt"), b"data").unwrap();
            Self(root)
        }
    }

    impl Drop for Fixture {
        fn drop(&mut self) {
            fs::remove_dir_all(&self.0).unwrap();
        }
    }

    #[test]
    fn resolves_relative_and_absolute_paths_inside_root() {
        let fixture = Fixture::new();
        let expected =
            crate::util::native_path::canonicalize(fixture.0.join("out/file.txt")).unwrap();
        for path in [
            PathBuf::from("out/file.txt"),
            fixture.0.join("out/file.txt"),
        ] {
            assert_eq!(resolve_within(&fixture.0, &path).unwrap(), expected);
        }
    }

    #[test]
    fn rejects_paths_outside_root() {
        let fixture = Fixture::new();
        let outside = Fixture::new();
        assert!(matches!(
            resolve_within(&fixture.0, &outside.0.join("out/file.txt")),
            Err(ScopedPathError::Escapes)
        ));
    }

    #[cfg(windows)]
    #[test]
    fn a_path_on_another_computer_is_refused_before_it_is_looked_up() {
        let fixture = Fixture::new();
        for path in [
            r"\\harborline.invalid\share\logo.png",
            "//harborline.invalid/share/logo.png",
            r"\\?\UNC\harborline.invalid\share\logo.png",
        ] {
            assert!(matches!(
                resolve_within(&fixture.0, &PathBuf::from(path)),
                Err(ScopedPathError::Escapes)
            ));
        }
    }

    #[test]
    fn rejects_parent_traversal_and_relative_roots() {
        let fixture = Fixture::new();
        assert!(matches!(
            resolve_within(&fixture.0, &PathBuf::from("out/../out/file.txt")),
            Err(ScopedPathError::Escapes)
        ));
        assert!(matches!(
            resolve_within(&PathBuf::from("relative"), &PathBuf::from("out")),
            Err(ScopedPathError::Escapes)
        ));
    }

    #[test]
    fn reports_missing_paths_as_unavailable() {
        let fixture = Fixture::new();
        assert!(matches!(
            resolve_within(&fixture.0, &PathBuf::from("out/missing.txt")),
            Err(ScopedPathError::Unavailable)
        ));
    }

    #[cfg(unix)]
    #[test]
    fn rejects_file_and_directory_symlink_escapes() {
        let fixture = Fixture::new();
        let outside = Fixture::new();
        std::os::unix::fs::symlink(outside.0.join("out/file.txt"), fixture.0.join("escape.txt"))
            .unwrap();
        std::os::unix::fs::symlink(&outside.0, fixture.0.join("escape")).unwrap();
        assert!(resolve_within(&fixture.0, &PathBuf::from("escape.txt")).is_err());
        assert!(super::open_within(&fixture.0, &PathBuf::from("escape.txt")).is_err());
        assert!(super::open_within(&fixture.0, &PathBuf::from("escape/out/file.txt")).is_err());
    }

    #[cfg(unix)]
    #[test]
    fn rejects_a_file_swapped_for_an_in_root_symlink_after_canonicalization() {
        let fixture = Fixture::new();
        let root = crate::util::native_path::canonicalize(&fixture.0).unwrap();
        let path = crate::util::native_path::canonicalize(root.join("out/file.txt")).unwrap();
        let relative = path.strip_prefix(&root).unwrap();
        fs::rename(&path, root.join("original.txt")).unwrap();
        std::os::unix::fs::symlink(root.join("original.txt"), &path).unwrap();
        assert!(super::open_relative(&root, relative).is_err());
    }

    #[cfg(unix)]
    #[test]
    fn rejects_a_directory_swapped_for_an_in_root_symlink_after_canonicalization() {
        let fixture = Fixture::new();
        let root = crate::util::native_path::canonicalize(&fixture.0).unwrap();
        let path = crate::util::native_path::canonicalize(root.join("out/file.txt")).unwrap();
        let relative = path.strip_prefix(&root).unwrap();
        fs::rename(root.join("out"), root.join("original")).unwrap();
        std::os::unix::fs::symlink(root.join("original"), root.join("out")).unwrap();
        assert!(super::open_relative(&root, relative).is_err());
    }

    #[cfg(any(unix, windows))]
    #[test]
    fn opens_a_file_inside_the_root_through_the_confined_open() {
        let fixture = Fixture::new();
        let root = crate::util::native_path::canonicalize(&fixture.0).unwrap();
        let mut file = super::open_confined(&root, &PathBuf::from("out/file.txt")).unwrap();
        let mut body = String::new();
        std::io::Read::read_to_string(&mut file, &mut body).unwrap();
        assert_eq!(body, "data");
        assert!(super::open_confined(&root, &PathBuf::from("out/../out/file.txt")).is_err());
    }

    #[cfg(windows)]
    #[test]
    fn refuses_a_folder_swapped_for_a_junction_after_canonicalization() {
        let fixture = Fixture::new();
        let outside = Fixture::new();
        let root = super::without_verbatim_disk(
            crate::util::native_path::canonicalize(&fixture.0).unwrap(),
        );
        fs::rename(root.join("out"), root.join("original")).unwrap();
        let made = std::process::Command::new("cmd")
            .arg("/C")
            .arg("mklink")
            .arg("/J")
            .arg(root.join("out"))
            .arg(outside.0.join("out"))
            .status()
            .unwrap();
        assert!(made.success());
        assert!(matches!(
            super::open_confined(&root, &PathBuf::from("out/file.txt")),
            Err(ScopedPathError::Escapes)
        ));
        fs::remove_dir(root.join("out")).unwrap();
    }

    #[cfg(not(any(unix, windows)))]
    #[test]
    fn refuses_strict_opens_on_unsupported_platforms() {
        let fixture = Fixture::new();
        assert!(matches!(
            super::open_within(&fixture.0, &PathBuf::from("out/file.txt")),
            Err(ScopedPathError::Unsupported)
        ));
    }
}
