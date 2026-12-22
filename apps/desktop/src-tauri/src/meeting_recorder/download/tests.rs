use std::io::{Cursor, Read};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;

use sha2::{Digest, Sha256};

use super::{
    download, remove_files, verify, DownloadError, Fetched, ModelSource, ModelSpec, Progress,
    PART_SUFFIX,
};

const MODEL_BYTES: usize = 300_000;

fn bytes() -> Vec<u8> {
    (0..MODEL_BYTES).map(|index| (index % 251) as u8).collect()
}

fn sha_of(data: &[u8]) -> String {
    format!("{:x}", Sha256::digest(data))
}

fn spec_for(data: &[u8]) -> ModelSpec {
    ModelSpec {
        file_name: "ggml-harborline-small.bin".to_string(),
        url: "fixture://harborline/model".to_string(),
        sha256: sha_of(data),
        size_bytes: data.len() as u64,
    }
}

struct Scratch(PathBuf);

impl Scratch {
    fn new() -> Self {
        let dir = std::env::temp_dir().join(format!(
            "goodboy-model-download-{:016x}",
            rand::random::<u64>()
        ));
        std::fs::create_dir_all(&dir).expect("scratch dir");
        Scratch(dir)
    }

    fn path(&self) -> &Path {
        &self.0
    }
}

impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

struct Truncated {
    inner: Cursor<Vec<u8>>,
    limit: usize,
    served: usize,
}

impl Read for Truncated {
    fn read(&mut self, out: &mut [u8]) -> std::io::Result<usize> {
        if self.served >= self.limit {
            return Ok(0);
        }
        let room = (self.limit - self.served).min(out.len());
        let read = self.inner.read(&mut out[..room])?;
        self.served += read;
        Ok(read)
    }
}

struct Fixture {
    data: Vec<u8>,
    is_range_ignored: bool,
    cut_after: Mutex<Option<usize>>,
    requests: Mutex<Vec<u64>>,
    calls: AtomicUsize,
}

impl Fixture {
    fn serving(data: Vec<u8>) -> Self {
        Fixture {
            data,
            is_range_ignored: false,
            cut_after: Mutex::new(None),
            requests: Mutex::new(Vec::new()),
            calls: AtomicUsize::new(0),
        }
    }

    fn cut_the_next_answer_after(&self, bytes: usize) {
        *self.cut_after.lock().expect("lock") = Some(bytes);
    }

    fn requested_offsets(&self) -> Vec<u64> {
        self.requests.lock().expect("lock").clone()
    }
}

impl ModelSource for Fixture {
    fn fetch(&self, _url: &str, from: u64) -> Result<Fetched, DownloadError> {
        self.calls.fetch_add(1, Ordering::SeqCst);
        self.requests.lock().expect("lock").push(from);
        let offset = from * u64::from(!self.is_range_ignored);
        let mut inner = Cursor::new(self.data.clone());
        inner.set_position(offset);
        let remaining = self.data.len() - offset as usize;
        let limit = self
            .cut_after
            .lock()
            .expect("lock")
            .take()
            .map_or(remaining, |cut| cut.min(remaining));
        Ok(Fetched {
            offset,
            body: Box::new(Truncated {
                inner,
                limit,
                served: 0,
            }),
        })
    }
}

fn run(dir: &Path, spec: &ModelSpec, source: &dyn ModelSource) -> Result<PathBuf, DownloadError> {
    download(dir, spec, source, &mut |_| {}, &|| false)
}

fn part_of(dir: &Path, spec: &ModelSpec) -> PathBuf {
    dir.join(format!("{}{PART_SUFFIX}", spec.file_name))
}

#[test]
fn a_clean_download_lands_verified_and_leaves_no_part_file() {
    let scratch = Scratch::new();
    let data = bytes();
    let spec = spec_for(&data);
    let path = run(scratch.path(), &spec, &Fixture::serving(data.clone())).expect("downloads");
    assert_eq!(std::fs::read(&path).expect("reads"), data);
    assert!(!part_of(scratch.path(), &spec).exists());
    assert_eq!(verify(scratch.path(), &spec), Ok(()));
}

#[test]
fn progress_runs_up_to_the_total() {
    let scratch = Scratch::new();
    let data = bytes();
    let spec = spec_for(&data);
    let mut last = 0;
    download(
        scratch.path(),
        &spec,
        &Fixture::serving(data),
        &mut |progress: Progress| last = progress.done_bytes,
        &|| false,
    )
    .expect("downloads");
    assert_eq!(last, MODEL_BYTES as u64);
}

#[test]
fn removing_a_model_takes_its_file_its_part_and_its_stamp() {
    let scratch = Scratch::new();
    let data = bytes();
    let spec = spec_for(&data);
    download(
        scratch.path(),
        &spec,
        &Fixture::serving(data),
        &mut |_| {},
        &|| false,
    )
    .expect("downloads");
    assert_eq!(verify(scratch.path(), &spec), Ok(()));
    std::fs::write(part_of(scratch.path(), &spec), b"left over").expect("part");
    remove_files(scratch.path(), &spec);
    let left: Vec<_> = std::fs::read_dir(scratch.path()).expect("dir").collect();
    assert!(left.is_empty());
}

#[test]
fn a_dropped_connection_keeps_the_part_and_the_next_run_resumes_from_it() {
    let scratch = Scratch::new();
    let data = bytes();
    let spec = spec_for(&data);
    let source = Fixture::serving(data.clone());
    source.cut_the_next_answer_after(100_000);
    let first = run(scratch.path(), &spec, &source);
    assert!(matches!(first, Err(DownloadError::Network(_))));
    assert_eq!(
        std::fs::metadata(part_of(scratch.path(), &spec))
            .expect("part stays")
            .len(),
        100_000
    );
    let path = run(scratch.path(), &spec, &source).expect("resumes");
    assert_eq!(std::fs::read(path).expect("reads"), data);
    assert_eq!(source.requested_offsets(), [0, 100_000]);
}

#[test]
fn a_server_that_ignores_the_range_restarts_the_file_from_zero() {
    let scratch = Scratch::new();
    let data = bytes();
    let spec = spec_for(&data);
    std::fs::write(part_of(scratch.path(), &spec), &data[..50_000]).expect("seeds a part");
    let mut source = Fixture::serving(data.clone());
    source.is_range_ignored = true;
    let path = run(scratch.path(), &spec, &source).expect("restarts");
    assert_eq!(std::fs::read(path).expect("reads"), data);
}

#[test]
fn a_checksum_mismatch_deletes_the_part_and_names_the_error() {
    let scratch = Scratch::new();
    let data = bytes();
    let mut spec = spec_for(&data);
    spec.sha256 = sha_of(b"some other model");
    let outcome = run(scratch.path(), &spec, &Fixture::serving(data));
    assert_eq!(outcome, Err(DownloadError::ChecksumMismatch));
    assert!(!part_of(scratch.path(), &spec).exists());
    assert!(!scratch.path().join(&spec.file_name).exists());
}

#[test]
fn a_part_with_flipped_bytes_fails_the_checksum_after_resume() {
    let scratch = Scratch::new();
    let data = bytes();
    let spec = spec_for(&data);
    let mut damaged = data[..120_000].to_vec();
    damaged[7] ^= 0xff;
    std::fs::write(part_of(scratch.path(), &spec), damaged).expect("seeds a part");
    let outcome = run(scratch.path(), &spec, &Fixture::serving(data));
    assert_eq!(outcome, Err(DownloadError::ChecksumMismatch));
    assert!(!part_of(scratch.path(), &spec).exists());
}

#[test]
fn a_part_larger_than_the_model_is_dropped_and_the_download_starts_over() {
    let scratch = Scratch::new();
    let data = bytes();
    let spec = spec_for(&data);
    std::fs::write(part_of(scratch.path(), &spec), vec![1_u8; MODEL_BYTES + 10])
        .expect("seeds a part");
    let source = Fixture::serving(data.clone());
    let path = run(scratch.path(), &spec, &source).expect("restarts");
    assert_eq!(std::fs::read(path).expect("reads"), data);
    assert_eq!(source.requested_offsets(), [0]);
}

#[test]
fn a_complete_part_is_verified_without_asking_the_server() {
    let scratch = Scratch::new();
    let data = bytes();
    let spec = spec_for(&data);
    std::fs::write(part_of(scratch.path(), &spec), &data).expect("seeds a part");
    let source = Fixture::serving(data);
    run(scratch.path(), &spec, &source).expect("finishes");
    assert_eq!(source.calls.load(Ordering::SeqCst), 0);
}

#[test]
fn an_installed_model_that_still_verifies_is_not_fetched_again() {
    let scratch = Scratch::new();
    let data = bytes();
    let spec = spec_for(&data);
    run(scratch.path(), &spec, &Fixture::serving(data.clone())).expect("downloads");
    let source = Fixture::serving(data);
    run(scratch.path(), &spec, &source).expect("is already there");
    assert_eq!(source.calls.load(Ordering::SeqCst), 0);
}

#[test]
fn a_truncated_installed_model_fails_verify_and_is_replaced_by_a_download() {
    let scratch = Scratch::new();
    let data = bytes();
    let spec = spec_for(&data);
    let path = scratch.path().join(&spec.file_name);
    std::fs::write(&path, &data[..1_000]).expect("seeds a truncated model");
    assert_eq!(
        verify(scratch.path(), &spec),
        Err(DownloadError::SizeMismatch)
    );
    run(scratch.path(), &spec, &Fixture::serving(data.clone())).expect("repairs");
    assert_eq!(verify(scratch.path(), &spec), Ok(()));
}

#[test]
fn a_flipped_byte_in_an_installed_model_fails_verify() {
    let scratch = Scratch::new();
    let data = bytes();
    let spec = spec_for(&data);
    let mut damaged = data;
    damaged[42] ^= 0x01;
    std::fs::write(scratch.path().join(&spec.file_name), damaged).expect("seeds a model");
    assert_eq!(
        verify(scratch.path(), &spec),
        Err(DownloadError::ChecksumMismatch)
    );
}

#[test]
fn a_verified_model_with_the_same_size_and_time_is_not_hashed_again() {
    let scratch = Scratch::new();
    let data = bytes();
    let spec = spec_for(&data);
    let path = scratch.path().join(&spec.file_name);
    std::fs::write(&path, &data).expect("seeds a model");
    assert_eq!(verify(scratch.path(), &spec), Ok(()));
    let modified = std::fs::metadata(&path)
        .and_then(|metadata| metadata.modified())
        .expect("reads the time");
    let mut damaged = data;
    damaged[42] ^= 0x01;
    std::fs::write(&path, damaged).expect("damages the model");
    std::fs::File::options()
        .write(true)
        .open(&path)
        .and_then(|file| file.set_modified(modified))
        .expect("restores the time");
    assert_eq!(verify(scratch.path(), &spec), Ok(()));
}

#[test]
fn a_verified_model_that_changes_in_time_is_hashed_again_and_a_bad_one_fails() {
    let scratch = Scratch::new();
    let data = bytes();
    let spec = spec_for(&data);
    let path = scratch.path().join(&spec.file_name);
    std::fs::write(&path, &data).expect("seeds a model");
    assert_eq!(verify(scratch.path(), &spec), Ok(()));
    let mut damaged = data;
    damaged[42] ^= 0x01;
    std::fs::write(&path, damaged).expect("damages the model");
    std::fs::File::options()
        .write(true)
        .open(&path)
        .and_then(|file| file.set_modified(std::time::SystemTime::UNIX_EPOCH))
        .expect("moves the time");
    assert_eq!(
        verify(scratch.path(), &spec),
        Err(DownloadError::ChecksumMismatch)
    );
}

#[test]
fn a_server_that_sends_too_much_is_a_size_error_and_leaves_no_part() {
    let scratch = Scratch::new();
    let data = bytes();
    let spec = spec_for(&data);
    let mut longer = data;
    longer.extend_from_slice(&[9_u8; 500]);
    let outcome = run(scratch.path(), &spec, &Fixture::serving(longer));
    assert_eq!(outcome, Err(DownloadError::SizeMismatch));
    assert!(!part_of(scratch.path(), &spec).exists());
}

#[test]
fn a_cancel_stops_the_copy_and_keeps_the_part_for_a_later_resume() {
    let scratch = Scratch::new();
    let data = bytes();
    let spec = spec_for(&data);
    let calls = AtomicUsize::new(0);
    let outcome = download(
        scratch.path(),
        &spec,
        &Fixture::serving(data),
        &mut |_| {},
        &|| calls.fetch_add(1, Ordering::SeqCst) >= 2,
    );
    assert_eq!(outcome, Err(DownloadError::Cancelled));
    assert!(part_of(scratch.path(), &spec).exists());
}

#[test]
fn a_file_name_that_climbs_out_of_the_folder_is_refused() {
    let scratch = Scratch::new();
    let data = bytes();
    for name in ["../escape.bin", "a/b.bin", "..", "", "model.bin.part"] {
        let mut spec = spec_for(&data);
        spec.file_name = name.to_string();
        assert!(matches!(
            run(scratch.path(), &spec, &Fixture::serving(data.clone())),
            Err(DownloadError::BadSpec(_))
        ));
    }
}

#[test]
fn a_checksum_that_is_not_a_sha256_digest_is_refused() {
    let scratch = Scratch::new();
    let data = bytes();
    let mut spec = spec_for(&data);
    spec.sha256 = "not-a-digest".to_string();
    assert!(matches!(
        run(scratch.path(), &spec, &Fixture::serving(data)),
        Err(DownloadError::BadSpec(_))
    ));
}
