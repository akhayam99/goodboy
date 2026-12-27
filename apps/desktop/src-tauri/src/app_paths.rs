use std::path::{Path, PathBuf};

use thiserror::Error;

pub(crate) const APP_DIR: &str = ".goodboy-prova";

#[derive(Debug, Error, PartialEq, Eq)]
pub(crate) enum AppPathsError {
    #[error("home directory not available")]
    NoHomeDir,
}

pub(crate) struct DataDirUnderParams<'a> {
    pub home: &'a Path,
}

pub(crate) fn data_dir_under(params: DataDirUnderParams) -> PathBuf {
    params.home.join(APP_DIR)
}

pub(crate) fn data_dir() -> Result<PathBuf, AppPathsError> {
    let home = dirs::home_dir().ok_or(AppPathsError::NoHomeDir)?;
    Ok(data_dir_under(DataDirUnderParams { home: &home }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_data_dir_is_the_app_folder_under_the_home() {
        let home = Path::new("/home/rowan");

        assert_eq!(
            data_dir_under(DataDirUnderParams { home }),
            PathBuf::from("/home/rowan/.goodboy-prova")
        );
    }

    #[test]
    fn the_data_dir_lives_under_the_real_home() {
        let home = dirs::home_dir().expect("a home directory");

        assert_eq!(data_dir().unwrap(), home.join(APP_DIR));
    }

    #[test]
    fn nobody_else_builds_the_path_of_the_data_dir() {
        let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("src");
        let mut files = Vec::new();
        crate::util::source_scan::rust_files(&root, &mut files);
        let offenders: Vec<String> = files
            .iter()
            .filter(|path| !path.ends_with("app_paths.rs") && !path.ends_with("tests.rs"))
            .filter(|path| {
                let text = std::fs::read_to_string(path).unwrap();
                let product = text.split("#[cfg(test)]").next().unwrap_or_default();
                [
                    "home.join(\".goodboy\")",
                    "home.join(APP_DIR)",
                    "[\".goodboy\", \"cache\"]",
                ]
                .iter()
                .any(|shape| product.contains(shape))
            })
            .map(|path| path.display().to_string())
            .collect();
        assert!(offenders.is_empty(), "{offenders:?}");
    }
}
