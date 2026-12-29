use windows_sys::Win32::System::LibraryLoader::{
    SetDefaultDllDirectories, LOAD_LIBRARY_SEARCH_DEFAULT_DIRS,
};

pub(crate) fn keep_to_our_folder_and_the_system() {
    let is_set = unsafe { SetDefaultDllDirectories(LOAD_LIBRARY_SEARCH_DEFAULT_DIRS) } != 0;
    if !is_set {
        crate::logging::early(format!(
            "[window] library_search_still_open reason={}",
            std::io::Error::last_os_error()
        ));
    }
}

#[cfg(test)]
mod tests {
    use std::path::Path;
    use std::process::Command;

    use windows_sys::Win32::System::LibraryLoader::LoadLibraryW;

    use super::*;

    const BEFORE: &str = "goodboy-planted-before.dll";
    const AFTER: &str = "goodboy-planted-after.dll";
    const CHILD: &str = "GOODBOY_LIBRARY_SEARCH";
    const THIS_TEST: &str =
        "platform::library_search::tests::a_library_in_a_folder_of_the_path_is_never_loaded";

    fn is_loaded(name: &str) -> bool {
        let name: Vec<u16> = format!("{name}\0").encode_utf16().collect();
        !unsafe { LoadLibraryW(name.as_ptr()) }.is_null()
    }

    #[test]
    fn a_library_in_a_folder_of_the_path_is_never_loaded() {
        if std::env::var_os(CHILD).is_some() {
            assert!(is_loaded(BEFORE), "without the rule the path is searched");
            keep_to_our_folder_and_the_system();
            assert!(!is_loaded(AFTER), "with the rule it is not");
            assert!(is_loaded("version.dll"), "the system still answers");
            return;
        }
        let folder = std::env::temp_dir().join(format!("goodboy-dll-{}", crate::util::uuid_v4()));
        std::fs::create_dir_all(&folder).expect("a folder");
        let system = std::env::var_os("SystemRoot").expect("the folder of the system");
        let library = Path::new(&system).join("System32").join("version.dll");
        for name in [BEFORE, AFTER] {
            std::fs::copy(&library, folder.join(name)).expect("plant a library");
        }

        let outcome = Command::new(std::env::current_exe().expect("this program"))
            .args(["--exact", THIS_TEST, "--nocapture"])
            .env(CHILD, "1")
            .env("PATH", &folder)
            .output()
            .expect("start the child");

        let _ = std::fs::remove_dir_all(&folder);
        assert!(
            outcome.status.success(),
            "{}",
            String::from_utf8_lossy(&outcome.stderr)
        );
    }
}
