use std::collections::HashMap;
use std::path::Path;
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};

use serde::Serialize;

use super::folder_size::{size_until, FolderSize};
use crate::util::MessageError;

const DISK_DEADLINE: Duration = Duration::from_secs(20);
const CACHE_TTL: Duration = Duration::from_secs(300);
const MAX_PATHS: usize = 64;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum DiskState {
    Measured,
    Missing,
    TimedOut,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct DiskUsage {
    pub(crate) path: String,
    pub(crate) bytes: Option<u64>,
    pub(crate) state: DiskState,
}

impl DiskUsage {
    fn of(path: &str, bytes: Option<u64>, state: DiskState) -> Self {
        Self {
            path: path.to_string(),
            bytes,
            state,
        }
    }
}

type Cache = HashMap<String, (Instant, DiskUsage)>;

static CACHE: LazyLock<Mutex<Cache>> = LazyLock::new(|| Mutex::new(HashMap::new()));

fn parse_du_kib(text: &str) -> Option<u64> {
    text.lines().next()?.split_whitespace().next()?.parse().ok()
}

fn usage_of_output(path: &str, is_timed_out: bool, stdout: &str) -> DiskUsage {
    if is_timed_out {
        return DiskUsage::of(path, None, DiskState::TimedOut);
    }
    match parse_du_kib(stdout) {
        Some(kib) => DiskUsage::of(path, Some(kib.saturating_mul(1024)), DiskState::Measured),
        None => DiskUsage::of(path, None, DiskState::Missing),
    }
}

fn measure(path: &str, deadline: Duration) -> DiskUsage {
    if !Path::new(path).is_dir() {
        return DiskUsage::of(path, None, DiskState::Missing);
    }
    if cfg!(windows) {
        return match size_until(Path::new(path), Instant::now() + deadline) {
            FolderSize::Whole(bytes) => DiskUsage::of(path, Some(bytes), DiskState::Measured),
            FolderSize::OutOfTime => DiskUsage::of(path, None, DiskState::TimedOut),
        };
    }
    let mut command = crate::proc::program::program("du");
    command.args(["-sk", path]);
    match crate::proc::probe::run(command, Instant::now() + deadline) {
        Ok(output) => usage_of_output(path, output.timed_out, &output.stdout),
        Err(_) => DiskUsage::of(path, None, DiskState::Missing),
    }
}

fn fresh(cache: &Cache, path: &str, now: Instant) -> Option<DiskUsage> {
    let (at, usage) = cache.get(path)?;
    (now.saturating_duration_since(*at) < CACHE_TTL).then(|| usage.clone())
}

fn usages(paths: &[String]) -> Vec<DiskUsage> {
    paths
        .iter()
        .take(MAX_PATHS)
        .map(|path| {
            let now = Instant::now();
            let hit = CACHE.lock().ok().and_then(|cache| fresh(&cache, path, now));
            if let Some(usage) = hit {
                return usage;
            }
            let usage = measure(path, DISK_DEADLINE);
            if let Ok(mut cache) = CACHE.lock() {
                cache.insert(path.clone(), (Instant::now(), usage.clone()));
            }
            usage
        })
        .collect()
}

#[tauri::command]
pub(crate) async fn monitor_disk(paths: Vec<String>) -> Result<Vec<DiskUsage>, MessageError> {
    tauri::async_runtime::spawn_blocking(move || usages(&paths))
        .await
        .map_err(|error| MessageError::Failed(error.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rejects_with_message_error<T>(
        _: impl std::future::Future<Output = Result<T, MessageError>>,
    ) {
    }

    #[test]
    fn monitor_disk_rejects_with_a_message_error() {
        rejects_with_message_error(monitor_disk(Vec::new()));
    }

    #[test]
    fn du_output_is_the_first_number_in_kibibytes() {
        assert_eq!(parse_du_kib("2048\t/work/tree\n"), Some(2048));
        assert_eq!(parse_du_kib(""), None);
        assert_eq!(parse_du_kib("du: nope\n"), None);
    }

    #[test]
    fn output_becomes_bytes_a_timeout_or_a_missing_path() {
        let measured = usage_of_output("/w", false, "3\t/w\n");
        assert_eq!(measured.bytes, Some(3072));
        assert_eq!(measured.state, DiskState::Measured);
        let timed_out = usage_of_output("/w", true, "3\t/w\n");
        assert_eq!(timed_out.bytes, None);
        assert_eq!(timed_out.state, DiskState::TimedOut);
        let missing = usage_of_output("/w", false, "");
        assert_eq!(missing.bytes, None);
        assert_eq!(missing.state, DiskState::Missing);
    }

    #[test]
    fn a_path_that_is_not_a_folder_is_missing() {
        let usage = measure("/definitely/not/a/folder/ledger-core", DISK_DEADLINE);
        assert_eq!(usage.state, DiskState::Missing);
        assert_eq!(usage.bytes, None);
    }

    #[test]
    fn a_cached_reading_is_used_until_it_expires() {
        let start = Instant::now();
        let usage = DiskUsage::of("/w", Some(10), DiskState::Measured);
        let mut cache = Cache::new();
        cache.insert("/w".to_string(), (start, usage.clone()));
        assert_eq!(
            fresh(&cache, "/w", start + Duration::from_secs(299)),
            Some(usage)
        );
        assert_eq!(fresh(&cache, "/w", start + CACHE_TTL), None);
        assert_eq!(fresh(&cache, "/other", start), None);
    }

    #[test]
    fn a_folder_with_a_file_reports_at_least_the_file_size() {
        let folder = std::env::temp_dir().join(format!("goodboy-disk-{}", std::process::id()));
        std::fs::create_dir_all(&folder).expect("create folder");
        std::fs::write(folder.join("blob"), vec![7u8; 64 * 1024]).expect("write file");
        let usage = measure(folder.to_str().expect("utf8 path"), DISK_DEADLINE);
        std::fs::remove_dir_all(&folder).expect("remove folder");
        assert_eq!(usage.state, DiskState::Measured);
        assert!(usage.bytes.expect("bytes") >= 64 * 1024);
    }
}
