use std::io;
use std::path::{Path, PathBuf};
use std::process::Command;

const ERROR_PRIVILEGE_NOT_HELD: i32 = 1314;

pub(crate) fn link_dir(resolved: &Path, target: &Path, link: &Path) -> io::Result<()> {
    match std::os::windows::fs::symlink_dir(target, link) {
        Ok(()) => Ok(()),
        Err(error) if error.raw_os_error() == Some(ERROR_PRIVILEGE_NOT_HELD) => {
            junction(resolved, link)
        }
        Err(error) => Err(error),
    }
}

fn cmd_exe() -> PathBuf {
    let root = std::env::var_os("SystemRoot").unwrap_or_else(|| "C:\\Windows".into());
    PathBuf::from(root).join("System32").join("cmd.exe")
}

fn quoted_for_cmd(path: &Path) -> io::Result<String> {
    let text = path
        .to_str()
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "path is not unicode"))?;
    if !path.is_absolute() || text.contains(['%', '"', '\r', '\n']) {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            format!("cannot link {text}: the folder name needs a plain absolute path"),
        ));
    }
    Ok(format!("\"{text}\""))
}

pub(crate) fn junction(target: &Path, link: &Path) -> io::Result<()> {
    use std::os::windows::process::CommandExt;
    let target = super::native_path::canonical(target)
        .ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "link target is missing"))?;
    let link = super::native_path::simplified(link.to_path_buf());
    let mut command = Command::new(cmd_exe());
    command.raw_arg(format!(
        "/d /v:off /c mklink /J {} {}",
        quoted_for_cmd(&link)?,
        quoted_for_cmd(&target)?
    ));
    crate::path_env::hide_console(&mut command);
    let out = command.output()?;
    let is_linked = std::fs::symlink_metadata(&link)
        .map(|meta| meta.file_type().is_symlink())
        .unwrap_or(false);
    if out.status.success() && is_linked {
        return Ok(());
    }
    Err(io::Error::other(format!(
        "mklink /J failed: {}",
        String::from_utf8_lossy(&out.stderr).trim()
    )))
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Scratch(PathBuf);

    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    fn scratch(tag: &str) -> Scratch {
        let root = std::env::temp_dir().join(format!(
            "goodboy-dir-link-{tag}-{:08x}",
            rand::random::<u32>()
        ));
        std::fs::create_dir_all(&root).expect("scratch");
        Scratch(root)
    }

    #[test]
    fn a_junction_reaches_its_target_and_removing_it_keeps_the_target() {
        let root = scratch("junction");
        let target = root.0.join("node_modules store").join("acme pkg");
        std::fs::create_dir_all(&target).unwrap();
        std::fs::write(target.join("index.js"), "module.exports = 1").unwrap();
        let copy = root.0.join("copy & co");
        std::fs::create_dir_all(&copy).unwrap();
        let link = copy.join("acme pkg");

        junction(&target, &link).expect("junction without developer mode");

        assert_eq!(
            std::fs::read_to_string(link.join("index.js")).unwrap(),
            "module.exports = 1"
        );
        std::fs::remove_dir_all(&copy).expect("remove the copy");
        assert!(target.join("index.js").is_file(), "target survives");
    }

    #[test]
    fn a_junction_refuses_a_percent_in_the_path() {
        let root = scratch("percent");
        let target = root.0.join("store");
        std::fs::create_dir_all(&target).unwrap();
        let link = root.0.join("100%PATH%");

        let error = junction(&target, &link).unwrap_err();

        assert_eq!(error.kind(), io::ErrorKind::InvalidInput);
        assert!(std::fs::symlink_metadata(&link).is_err());
    }

    #[test]
    fn link_dir_makes_a_working_directory_link() {
        let root = scratch("link-dir");
        let target = root.0.join("store");
        std::fs::create_dir_all(&target).unwrap();
        std::fs::write(target.join("a.txt"), "a").unwrap();
        let link = root.0.join("linked");

        link_dir(&target, &target, &link).expect("symlink or junction");

        assert_eq!(std::fs::read_to_string(link.join("a.txt")).unwrap(), "a");
    }
}
