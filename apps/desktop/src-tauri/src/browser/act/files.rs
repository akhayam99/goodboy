use std::collections::BTreeSet;
use std::fs::{File, Metadata};
use std::io::Read;
use std::path::{Component, Path, PathBuf};
use std::time::SystemTime;

use sha2::{Digest, Sha256};

use super::folder::Folder;
use super::grant::Grant;
use super::secret_files::is_secret_file;
use super::text::{is_masked, shown_in_middle};
use crate::attachment::{mime_for, ATTACH_SUBDIR};
use crate::util::native_path::canonicalize;
use crate::util::scoped_path::open_marked;

pub(crate) const MAX_FILE_BYTES: u64 = 10 * 1024 * 1024;
pub(crate) const MAX_ALL_BYTES: u64 = 25 * 1024 * 1024;
pub(crate) const MAX_FILES: usize = 10;
const FINDER_ALIAS: &[u8] = b"book\0\0\0\0mark\0\0\0\0";
const UUID_CHARS: usize = 36;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum FileWhy {
    Outside,
    Alias,
    Hidden,
    NotAttached,
    SecretName,
    SecretInside,
    NotAFile,
    Empty,
    TooLarge,
    TooMuch,
    TooMany,
    Missing,
    Changed,
    NotTaken,
    TooManyForField,
    NotDropped,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct FileRefusal {
    pub(crate) why: FileWhy,
    pub(crate) name: String,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub(crate) struct Roots {
    pub(crate) folders: Vec<Folder>,
    pub(crate) others: Vec<PathBuf>,
    pub(crate) scratch: Option<Folder>,
    pub(crate) is_scratch_open: bool,
    pub(crate) attached: BTreeSet<String>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Stamp {
    pub(crate) path: PathBuf,
    pub(crate) name: String,
    pub(crate) size: u64,
    pub(crate) modified_ms: i64,
    place: String,
    digest: [u8; 32],
}

#[derive(Debug)]
pub(crate) struct Picked {
    pub(crate) stamp: Stamp,
    pub(crate) mime: &'static str,
    pub(crate) bytes: Vec<u8>,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub(crate) enum Way {
    #[default]
    Field,
    Chooser,
    Zone,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Plan {
    pub(crate) grant: Grant,
    pub(crate) way: Way,
    pub(crate) can_take_a_drop: bool,
    pub(crate) stamps: Vec<Stamp>,
}

#[derive(Clone, Copy)]
pub(crate) struct PickParams<'a> {
    pub(crate) roots: &'a Roots,
    pub(crate) paths: &'a [PathBuf],
}

struct Place<'a> {
    root: &'a Folder,
    relative: PathBuf,
    is_attachment: bool,
}

fn is_misleading_letter(letter: char) -> bool {
    letter.is_control()
        || matches!(
            letter,
            '\u{200b}'..='\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2060}'..='\u{206f}' | '\u{feff}'
        )
}

fn last_part_of(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy())
        .unwrap_or_default()
        .chars()
        .filter(|letter| !is_misleading_letter(*letter))
        .collect()
}

fn is_uuid(text: &str) -> bool {
    text.len() == UUID_CHARS
        && text.bytes().enumerate().all(|(at, byte)| match at {
            8 | 13 | 18 | 23 => byte == b'-',
            _ => byte.is_ascii_hexdigit(),
        })
}

pub(crate) fn name_of(path: &Path) -> String {
    let name = last_part_of(path);
    let is_stored = path
        .parent()
        .is_some_and(|parent| parent.ends_with(ATTACH_SUBDIR));
    let given = name
        .get(..UUID_CHARS)
        .filter(|id| is_stored && is_uuid(id))
        .and_then(|_| name.get(UUID_CHARS..)?.strip_prefix('-'))
        .filter(|given| !given.is_empty());
    match given {
        Some(given) => given.to_string(),
        None => name,
    }
}

fn type_of(path: &Path) -> &'static str {
    let ending = path
        .extension()
        .and_then(|ending| ending.to_str())
        .map(str::to_ascii_lowercase);
    match ending.as_deref() {
        Some("mp4") => "video/mp4",
        Some("mov") => "video/quicktime",
        Some("webm") => "video/webm",
        Some("mp3") => "audio/mpeg",
        Some("wav") => "audio/wav",
        Some("heic") => "image/heic",
        Some("html" | "htm") => "text/html",
        Some("zip") => "application/zip",
        Some("gz") => "application/gzip",
        Some("pptx") => "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        _ => mime_for(path),
    }
}

fn climbs(path: &Path) -> bool {
    path.components().any(|part| part == Component::ParentDir)
}

fn below<'a>(root: &'a Folder, path: &Path) -> Option<(&'a Folder, PathBuf)> {
    let relative = path
        .strip_prefix(&root.path)
        .or_else(|_| path.strip_prefix(&root.real))
        .ok()?
        .to_path_buf();
    Some((root, relative))
}

fn slashed(relative: &Path) -> Option<String> {
    let parts: Option<Vec<&str>> = relative
        .components()
        .map(|part| match part {
            Component::Normal(name) => name.to_str(),
            _ => None,
        })
        .collect();
    Some(parts?.join("/"))
}

fn attachment_of(relative: &Path) -> Option<String> {
    let text = slashed(relative)?;
    let name = text.strip_prefix(ATTACH_SUBDIR)?.strip_prefix('/')?;
    let is_one_name = !name.is_empty() && !name.contains('/');
    is_one_name.then_some(text)
}

fn original_of_a_copy<'a>(roots: &'a Roots, path: &Path) -> Option<(&'a Folder, PathBuf)> {
    let folder = path.parent()?;
    let relative = Path::new(ATTACH_SUBDIR).join(path.file_name()?);
    let is_attached = roots.attached.contains(&slashed(&relative)?);
    if !folder.ends_with(ATTACH_SUBDIR) || !is_attached {
        return None;
    }
    let scratch = roots.scratch.as_ref()?;
    std::fs::symlink_metadata(scratch.real.join(&relative)).ok()?;
    Some((scratch, relative))
}

fn place_of<'a>(roots: &'a Roots, path: &Path) -> Result<Place<'a>, FileWhy> {
    if !path.is_absolute() || climbs(path) {
        return Err(FileWhy::Outside);
    }
    let (root, relative) = roots
        .folders
        .iter()
        .chain(&roots.scratch)
        .filter_map(|root| below(root, path))
        .max_by_key(|(root, _)| root.real.components().count())
        .or_else(|| original_of_a_copy(roots, path))
        .ok_or(FileWhy::Outside)?;
    let scratch = roots.scratch.as_ref();
    if let Some(stored) = attachment_of(&relative) {
        if !roots.attached.contains(&stored) {
            return Err(FileWhy::NotAttached);
        }
        let original = scratch
            .filter(|scratch| std::fs::symlink_metadata(scratch.real.join(&relative)).is_ok());
        return Ok(Place {
            root: original.unwrap_or(root),
            relative,
            is_attachment: true,
        });
    }
    if !roots.is_scratch_open && scratch.is_some_and(|scratch| scratch.real == root.real) {
        return Err(FileWhy::Outside);
    }
    Ok(Place {
        root,
        relative,
        is_attachment: false,
    })
}

fn named_badly(relative: &Path, is_attachment: bool) -> Option<FileWhy> {
    let parts: Option<Vec<&str>> = relative
        .components()
        .map(|part| part.as_os_str().to_str())
        .collect();
    let Some(parts) = parts else {
        return Some(FileWhy::NotAFile);
    };
    let is_secret = parts.last().is_some_and(|name| is_secret_file(name))
        || (is_attachment && is_secret_file(&name_of(relative)));
    if is_secret {
        return Some(FileWhy::SecretName);
    }
    let is_hidden = !is_attachment && parts.iter().any(|part| part.starts_with('.'));
    is_hidden.then_some(FileWhy::Hidden)
}

fn why_closed(root: &Path, relative: &Path) -> FileWhy {
    let mut here = root.to_path_buf();
    for part in relative.components() {
        here.push(part);
        match std::fs::symlink_metadata(&here) {
            Err(_) => return FileWhy::Missing,
            Ok(meta) if meta.file_type().is_symlink() => return FileWhy::Alias,
            Ok(_) => {}
        }
    }
    FileWhy::NotAFile
}

#[cfg(unix)]
fn is_same_file(open: &Metadata, named: &Metadata) -> bool {
    use std::os::unix::fs::MetadataExt;
    open.dev() == named.dev() && open.ino() == named.ino()
}

#[cfg(not(unix))]
fn is_same_file(open: &Metadata, named: &Metadata) -> bool {
    open.len() == named.len() && open.modified().ok() == named.modified().ok()
}

#[cfg(unix)]
fn has_other_names(open: &Metadata) -> bool {
    use std::os::unix::fs::MetadataExt;
    open.nlink() > 1
}

#[cfg(not(unix))]
fn has_other_names(_open: &Metadata) -> bool {
    false
}

fn modified_ms_of(open: &Metadata) -> i64 {
    open.modified()
        .ok()
        .and_then(|at| at.duration_since(SystemTime::UNIX_EPOCH).ok())
        .and_then(|passed| i64::try_from(passed.as_millis()).ok())
        .unwrap_or_default()
}

fn wide_text_of(bytes: &[u8]) -> Option<String> {
    let read: fn([u8; 2]) -> u16 = match bytes {
        [0xff, 0xfe, ..] => u16::from_le_bytes,
        [0xfe, 0xff, ..] => u16::from_be_bytes,
        _ => return None,
    };
    let units: Vec<u16> = bytes[2..]
        .as_chunks::<2>()
        .0
        .iter()
        .map(|pair| read(*pair))
        .collect();
    Some(String::from_utf16_lossy(&units))
}

fn holds_a_secret(bytes: &[u8]) -> bool {
    if let Some(text) = wide_text_of(bytes) {
        return is_masked(&text);
    }
    !bytes.contains(&0) && is_masked(&String::from_utf8_lossy(bytes))
}

struct Opened {
    file: File,
    meta: Metadata,
    path: PathBuf,
}

fn open(place: &Place<'_>) -> Result<Opened, FileWhy> {
    if let Some(why) = named_badly(&place.relative, place.is_attachment) {
        return Err(why);
    }
    let root = place.root;
    let file = open_marked(&root.real, root.mark, &place.relative).map_err(|_| {
        match root.is_in_place() {
            true => why_closed(&root.real, &place.relative),
            false => FileWhy::Outside,
        }
    })?;
    let meta = file.metadata().map_err(|_| FileWhy::Missing)?;
    if !meta.is_file() {
        return Err(FileWhy::NotAFile);
    }
    let path = canonicalize(root.real.join(&place.relative)).map_err(|_| FileWhy::Changed)?;
    let named = std::fs::symlink_metadata(&path).map_err(|_| FileWhy::Changed)?;
    let real = path
        .strip_prefix(&root.real)
        .map_err(|_| FileWhy::Outside)?;
    if !is_same_file(&meta, &named) {
        return Err(FileWhy::Changed);
    }
    if let Some(why) = named_badly(real, place.is_attachment) {
        return Err(why);
    }
    if has_other_names(&meta) {
        return Err(FileWhy::Alias);
    }
    Ok(Opened { file, meta, path })
}

fn place_text_of(place: &Place<'_>) -> String {
    if place.is_attachment {
        return "you attached".to_string();
    }
    let root = place.root.real.file_name().map(Path::new);
    let parts: Vec<String> = root
        .into_iter()
        .chain(place.relative.parent())
        .flat_map(Path::components)
        .map(|part| last_part_of(Path::new(part.as_os_str())))
        .filter(|part| !part.is_empty() && !is_uuid(part))
        .collect();
    match parts.is_empty() {
        true => "of this session".to_string(),
        false => format!("in {}", parts.join("/")),
    }
}

fn is_of_another_project(roots: &Roots, place: &Place<'_>, path: &Path) -> bool {
    roots
        .others
        .iter()
        .any(|other| path.starts_with(other) && !place.root.real.starts_with(other))
}

fn pick(roots: &Roots, path: &Path) -> Result<Picked, FileWhy> {
    let place = place_of(roots, path)?;
    let Opened { file, meta, path } = open(&place)?;
    if is_of_another_project(roots, &place, &path) {
        return Err(FileWhy::Outside);
    }
    if meta.len() == 0 {
        return Err(FileWhy::Empty);
    }
    if meta.len() > MAX_FILE_BYTES {
        return Err(FileWhy::TooLarge);
    }
    let mut bytes = Vec::with_capacity(usize::try_from(meta.len()).unwrap_or_default());
    file.take(MAX_FILE_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| FileWhy::Missing)?;
    let size = bytes.len() as u64;
    if size != meta.len() {
        return Err(FileWhy::Changed);
    }
    if bytes.starts_with(FINDER_ALIAS) {
        return Err(FileWhy::Alias);
    }
    if holds_a_secret(&bytes) {
        return Err(FileWhy::SecretInside);
    }
    Ok(Picked {
        stamp: Stamp {
            name: name_of(&path),
            size,
            modified_ms: modified_ms_of(&meta),
            place: place_text_of(&place),
            digest: Sha256::digest(&bytes).into(),
            path,
        },
        mime: type_of(&place.relative),
        bytes,
    })
}

pub(crate) fn shown_name_of(path: &Path) -> String {
    shown_in_middle(&name_of(path))
}

fn refusal_for(path: &Path, why: FileWhy) -> FileRefusal {
    FileRefusal {
        why,
        name: shown_name_of(path),
    }
}

pub(crate) fn pick_all(
    PickParams { roots, paths }: PickParams<'_>,
) -> Result<Vec<Picked>, FileRefusal> {
    if paths.len() > MAX_FILES {
        return Err(FileRefusal {
            why: FileWhy::TooMany,
            name: String::new(),
        });
    }
    let mut picked: Vec<Picked> = Vec::new();
    let mut all_bytes = 0;
    for path in paths {
        let one = pick(roots, path).map_err(|why| refusal_for(path, why))?;
        if picked.iter().any(|held| held.stamp.path == one.stamp.path) {
            continue;
        }
        all_bytes += one.stamp.size;
        if all_bytes > MAX_ALL_BYTES {
            return Err(refusal_for(path, FileWhy::TooMuch));
        }
        picked.push(one);
    }
    Ok(picked)
}

pub(crate) fn pick_again(plan: &Plan) -> Result<Vec<Picked>, FileRefusal> {
    let paths: Vec<PathBuf> = plan.stamps.iter().map(|stamp| stamp.path.clone()).collect();
    let Some(roots) = plan.grant.now() else {
        return Err(FileRefusal {
            why: FileWhy::Outside,
            name: String::new(),
        });
    };
    let picked = pick_all(PickParams {
        roots: &roots,
        paths: &paths,
    })?;
    let changed = plan
        .stamps
        .iter()
        .enumerate()
        .find(|(at, stamp)| picked.get(*at).map(|one| &one.stamp) != Some(stamp));
    match changed {
        Some((_, stamp)) => Err(refusal_for(&stamp.path, FileWhy::Changed)),
        None => Ok(picked),
    }
}

pub(crate) fn size_text_of(bytes: u64) -> String {
    const KB: u64 = 1024;
    const MB: u64 = KB * KB;
    match bytes {
        1 => "1 byte".to_string(),
        _ if bytes < KB => format!("{bytes} bytes"),
        _ if bytes < MB => format!("{} KB", bytes / KB),
        _ => format!("{}.{} MB", bytes / MB, bytes % MB * 10 / MB),
    }
}

pub(crate) fn question_text_of(stamps: &[Stamp]) -> String {
    stamps
        .iter()
        .map(|stamp| {
            format!(
                "{}, {}, {}",
                shown_in_middle(&stamp.name),
                size_text_of(stamp.size),
                shown_in_middle(&stamp.place)
            )
        })
        .collect::<Vec<_>>()
        .join("\n")
}

fn why_text_of(why: FileWhy) -> &'static str {
    match why {
        FileWhy::Outside => "it is not in a folder of this session. Only a file of a mount, of the folder you work in, of a saved artifact or one the user attached can go in. Name the file in your report, so the user can attach it to a message.",
        FileWhy::Alias => "it is a link or has a second name, and only the file itself can go in.",
        FileWhy::Hidden => "a hidden file or a file in a hidden folder never goes in.",
        FileWhy::NotAttached => "it was not attached to a message of this session.",
        FileWhy::SecretName => "its name says that it holds a key or a password, so it never goes in.",
        FileWhy::SecretInside => "it holds something that looks like a secret, so it never goes in.",
        FileWhy::NotAFile => "it is not a plain file.",
        FileWhy::Empty => "it is empty.",
        FileWhy::TooLarge => "it is larger than 10 MB, the limit for one file.",
        FileWhy::TooMuch => "all files together are larger than 25 MB, the limit for one attach.",
        FileWhy::TooMany => "one attach takes at most 10 files.",
        FileWhy::Missing => "there is no such file to read. Check the path.",
        FileWhy::Changed => "the file changed since the user was asked, so nothing was attached. Attach it again and the user is asked again.",
        FileWhy::NotTaken => "that field does not take this kind of file.",
        FileWhy::TooManyForField => "that field takes one file, so nothing was attached. Attach one.",
        FileWhy::NotDropped => "the page did not say that it took the file. Look at the page first. If the file is not there, attach it once more to try another way, or tell the user.",
    }
}

pub(crate) fn message_of(refusal: &FileRefusal) -> String {
    let why = why_text_of(refusal.why);
    match refusal.name.is_empty() {
        true => why.to_string(),
        false => format!("{}: {why}", refusal.name),
    }
}

#[cfg(test)]
#[path = "tests/files.rs"]
mod tests;
