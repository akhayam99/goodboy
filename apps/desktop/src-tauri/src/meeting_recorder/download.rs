use std::fs::{self, File, OpenOptions};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use sha2::{Digest, Sha256};
use thiserror::Error;

const CHUNK_BYTES: usize = 64 * 1024;
const PART_SUFFIX: &str = ".part";
const STAMP_SUFFIX: &str = ".verified";

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct ModelSpec {
    pub file_name: String,
    pub url: String,
    pub sha256: String,
    pub size_bytes: u64,
}

#[derive(Debug, Error, PartialEq, Eq)]
pub(crate) enum DownloadError {
    #[error("{0}")]
    BadSpec(String),
    #[error("{0}")]
    Io(String),
    #[error("{0}")]
    Network(String),
    #[error("the model was not found on the server")]
    Missing,
    #[error("the downloaded model does not match its checksum")]
    ChecksumMismatch,
    #[error("the downloaded model has the wrong size")]
    SizeMismatch,
    #[error("the download was cancelled")]
    Cancelled,
}

pub(crate) struct Fetched {
    pub offset: u64,
    pub body: Box<dyn Read + Send>,
}

pub(crate) trait ModelSource: Send + Sync {
    fn fetch(&self, url: &str, from: u64) -> Result<Fetched, DownloadError>;
}

pub(crate) struct Progress {
    pub done_bytes: u64,
}

fn io_error(error: std::io::Error) -> DownloadError {
    DownloadError::Io(error.to_string())
}

fn checked_name(spec: &ModelSpec) -> Result<(), DownloadError> {
    let name = spec.file_name.as_str();
    let is_plain = !name.is_empty()
        && name != "."
        && name != ".."
        && !name.contains(['/', '\\', '\0'])
        && !name.ends_with(PART_SUFFIX);
    if !is_plain {
        return Err(DownloadError::BadSpec(
            "the model file name is not a plain file name".to_string(),
        ));
    }
    let is_hex = spec.sha256.len() == 64 && spec.sha256.chars().all(|c| c.is_ascii_hexdigit());
    if !is_hex {
        return Err(DownloadError::BadSpec(
            "the model checksum is not a sha256 digest".to_string(),
        ));
    }
    if spec.size_bytes == 0 {
        return Err(DownloadError::BadSpec("the model size is zero".to_string()));
    }
    Ok(())
}

fn final_path(dir: &Path, spec: &ModelSpec) -> PathBuf {
    dir.join(&spec.file_name)
}

fn part_path(dir: &Path, spec: &ModelSpec) -> PathBuf {
    dir.join(format!("{}{PART_SUFFIX}", spec.file_name))
}

pub(crate) fn length_of_part(dir: &Path, spec: &ModelSpec) -> u64 {
    length_of(&part_path(dir, spec))
}

pub(crate) fn discard_part(dir: &Path, spec: &ModelSpec) {
    discard(&part_path(dir, spec));
}

pub(crate) fn remove_files(dir: &Path, spec: &ModelSpec) {
    discard(&final_path(dir, spec));
    discard(&part_path(dir, spec));
    discard(&stamp_path(dir, spec));
}

fn digest_of(path: &Path) -> Result<String, DownloadError> {
    let mut file = File::open(path).map_err(io_error)?;
    let mut hasher = Sha256::new();
    let mut buffer = vec![0_u8; CHUNK_BYTES];
    loop {
        let read = file.read(&mut buffer).map_err(io_error)?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }
    Ok(format!("{:x}", hasher.finalize()))
}

fn length_of(path: &Path) -> u64 {
    fs::metadata(path).map_or(0, |metadata| metadata.len())
}

fn stamp_path(dir: &Path, spec: &ModelSpec) -> PathBuf {
    dir.join(format!("{}{STAMP_SUFFIX}", spec.file_name))
}

fn stamp_of(path: &Path, spec: &ModelSpec) -> Option<String> {
    let metadata = fs::metadata(path).ok()?;
    let modified = metadata.modified().ok()?.duration_since(UNIX_EPOCH).ok()?;
    Some(format!(
        "{} {} {}",
        spec.sha256.to_ascii_lowercase(),
        metadata.len(),
        modified.as_nanos()
    ))
}

pub(crate) fn verify(dir: &Path, spec: &ModelSpec) -> Result<(), DownloadError> {
    checked_name(spec)?;
    let path = final_path(dir, spec);
    if length_of(&path) != spec.size_bytes {
        return Err(DownloadError::SizeMismatch);
    }
    let stamp = stamp_of(&path, spec);
    let recorded = fs::read_to_string(stamp_path(dir, spec)).ok();
    if stamp.is_some() && recorded.as_deref().map(str::trim) == stamp.as_deref() {
        return Ok(());
    }
    if !digest_of(&path)?.eq_ignore_ascii_case(&spec.sha256) {
        discard(&stamp_path(dir, spec));
        return Err(DownloadError::ChecksumMismatch);
    }
    if let Some(stamp) = stamp {
        let _ = fs::write(stamp_path(dir, spec), stamp);
    }
    Ok(())
}

fn discard(path: &Path) {
    let _ = fs::remove_file(path);
}

fn open_part(path: &Path, offset: u64, resume_from: u64) -> Result<File, DownloadError> {
    if offset == resume_from && resume_from > 0 {
        return OpenOptions::new().append(true).open(path).map_err(io_error);
    }
    if offset == 0 {
        return File::create(path).map_err(io_error);
    }
    Err(DownloadError::Network(
        "the server answered from an unexpected offset".to_string(),
    ))
}

fn copy_body(
    fetched: Fetched,
    part: &mut File,
    from: u64,
    spec: &ModelSpec,
    on_progress: &mut dyn FnMut(Progress),
    is_cancelled: &dyn Fn() -> bool,
) -> Result<u64, DownloadError> {
    let mut body = fetched.body;
    let mut done = from;
    let mut buffer = vec![0_u8; CHUNK_BYTES];
    loop {
        if is_cancelled() {
            return Err(DownloadError::Cancelled);
        }
        let read = body
            .read(&mut buffer)
            .map_err(|error| DownloadError::Network(error.to_string()))?;
        if read == 0 {
            return Ok(done);
        }
        part.write_all(&buffer[..read]).map_err(io_error)?;
        done += read as u64;
        if done > spec.size_bytes {
            return Err(DownloadError::SizeMismatch);
        }
        on_progress(Progress { done_bytes: done });
    }
}

pub(crate) fn download(
    dir: &Path,
    spec: &ModelSpec,
    source: &dyn ModelSource,
    on_progress: &mut dyn FnMut(Progress),
    is_cancelled: &dyn Fn() -> bool,
) -> Result<PathBuf, DownloadError> {
    checked_name(spec)?;
    fs::create_dir_all(dir).map_err(io_error)?;
    let target = final_path(dir, spec);
    if target.exists() {
        if verify(dir, spec).is_ok() {
            return Ok(target);
        }
        discard(&target);
    }
    let part = part_path(dir, spec);
    let mut resume_from = length_of(&part);
    if resume_from > spec.size_bytes {
        discard(&part);
        resume_from = 0;
    }
    if resume_from < spec.size_bytes {
        let fetched = source.fetch(&spec.url, resume_from)?;
        let mut file = open_part(&part, fetched.offset, resume_from)?;
        let from = fetched.offset;
        let reached = match copy_body(fetched, &mut file, from, spec, on_progress, is_cancelled) {
            Ok(reached) => reached,
            Err(DownloadError::SizeMismatch) => {
                discard(&part);
                return Err(DownloadError::SizeMismatch);
            }
            Err(error) => return Err(error),
        };
        file.flush().map_err(io_error)?;
        if reached < spec.size_bytes {
            return Err(DownloadError::Network(
                "the connection closed before the model finished".to_string(),
            ));
        }
    }
    let actual = digest_of(&part)?;
    if !actual.eq_ignore_ascii_case(&spec.sha256) {
        discard(&part);
        return Err(DownloadError::ChecksumMismatch);
    }
    crate::proc::rename::replace(&part, &target).map_err(io_error)?;
    Ok(target)
}

#[cfg(test)]
mod tests;
