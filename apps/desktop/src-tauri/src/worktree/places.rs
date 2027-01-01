use super::error::WorktreeError;
use crate::util::lock_or_recover;
use crate::util::native_path;
use rusqlite::{Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
#[cfg(not(test))]
use std::sync::Mutex;

const PLACES_KEY: &str = "worktree.places";
const PLACE_MARK: &str = ".goodboy-worktrees";
const LONGEST_PLACE_ON_WINDOWS: usize = 100;

#[derive(Debug, Clone, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct Places {
    pub(crate) chosen: Option<PathBuf>,
    pub(crate) used: Vec<PathBuf>,
    #[serde(skip)]
    pub(crate) is_unread: bool,
}

impl Places {
    pub(crate) fn every(&self) -> Vec<PathBuf> {
        let mut found: Vec<PathBuf> = Vec::new();
        for place in self.chosen.iter().chain(&self.used) {
            if !found.iter().any(|known| native_path::same(known, place)) {
                found.push(place.clone());
            }
        }
        found
    }

    fn away_holding(&self, path: &Path) -> Option<PathBuf> {
        self.every()
            .into_iter()
            .find(|place| native_path::is_inside(path, place) && !is_there(place))
    }
}

#[cfg(not(test))]
static PLACES: Mutex<Option<Places>> = Mutex::new(None);

#[cfg(test)]
thread_local! {
    static PLACES: std::cell::RefCell<Option<Places>> = const { std::cell::RefCell::new(None) };
}

#[cfg(not(test))]
pub(crate) fn known_places() -> Places {
    lock_or_recover(&PLACES).clone().unwrap_or_default()
}

#[cfg(test)]
pub(crate) fn known_places() -> Places {
    PLACES.with(|held| held.borrow().clone().unwrap_or_default())
}

#[cfg(not(test))]
fn hold(places: Places) {
    *lock_or_recover(&PLACES) = Some(places);
}

#[cfg(test)]
pub(crate) fn hold(places: Places) {
    PLACES.with(|held| *held.borrow_mut() = Some(places));
}

fn is_there(place: &Path) -> bool {
    place.join(PLACE_MARK).is_file()
}

fn has_lost_mark(place: &Path) -> bool {
    let is_empty = std::fs::read_dir(place).map_or(true, |mut held| held.next().is_none());
    !is_empty && !is_there(place)
}

pub(super) fn refusal_of_away(place: &Path) -> WorktreeError {
    let shown = place.to_string_lossy().into_owned();
    if has_lost_mark(place) {
        return WorktreeError::PlaceLostMark { place: shown };
    }
    WorktreeError::PlaceAway { place: shown }
}

pub(crate) fn away_place_of(path: &Path) -> Option<PathBuf> {
    if std::fs::symlink_metadata(path).is_ok() {
        return None;
    }
    known_places().away_holding(path)
}

pub(crate) fn is_away(path: &Path) -> bool {
    away_place_of(path).is_some()
}

pub(super) fn is_in_a_place(path: &Path) -> bool {
    known_places()
        .every()
        .iter()
        .any(|place| native_path::is_inside(path, place))
}

pub(crate) fn is_by_rename() -> bool {
    let places = known_places();
    cfg!(windows) || places.is_unread || !places.every().is_empty()
}

fn stored_places(conn: &Connection) -> Result<Places, String> {
    let raw: Option<String> = conn
        .query_row(
            "SELECT value FROM settings WHERE key = ?1",
            [PLACES_KEY],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| error.to_string())?;
    let Some(raw) = raw else {
        return Ok(Places::default());
    };
    serde_json::from_str(&raw).map_err(|error| error.to_string())
}

pub(crate) fn hydrate_places(conn: &Connection) {
    match stored_places(conn) {
        Ok(places) => hold(places),
        Err(error) => {
            log::warn!("[worktree] the folder for new worktrees is unreadable: {error}");
            hold(Places {
                is_unread: true,
                ..known_places()
            });
        }
    }
}

fn refused(kind: &'static str, message: &'static str) -> WorktreeError {
    WorktreeError::PlaceRefused { kind, message }
}

fn is_in_a_repository(place: &Path) -> bool {
    place
        .ancestors()
        .any(|above| std::fs::symlink_metadata(above.join(".git")).is_ok())
}

fn is_too_long(place: &Path) -> bool {
    place.to_string_lossy().encode_utf16().count() > LONGEST_PLACE_ON_WINDOWS
}

fn not_writable() -> WorktreeError {
    refused(
        "place_not_writable",
        "That folder can't be written to. Pick another one.",
    )
}

fn prepare_place(place: &Path, data_dir: Option<&Path>) -> Result<PathBuf, WorktreeError> {
    if let Some(refusal) = native_path::refusal_of(place) {
        return Err(refused(
            refusal.code(),
            "Worktrees can't be kept in that folder. Pick one on this computer.",
        ));
    }
    if !place.is_absolute() || !place.is_dir() {
        return Err(refused(
            "place_not_there",
            "That folder isn't there. Pick another one.",
        ));
    }
    let found = native_path::canonicalize(place)?;
    if is_in_a_repository(&found) {
        return Err(refused(
            "place_in_repository",
            "That folder is inside a repository. Pick one outside.",
        ));
    }
    let is_ours = data_dir
        .and_then(native_path::canonical)
        .is_some_and(|data| {
            native_path::same(&found, &data) || native_path::is_inside(&found, &data)
        });
    if is_ours {
        return Err(refused(
            "place_in_app_folder",
            "That folder holds the app's own data. Pick another one.",
        ));
    }
    if cfg!(windows) && is_too_long(&found) {
        return Err(refused(
            "place_too_long",
            "That path is too long for Windows. Pick a folder closer to the disk.",
        ));
    }
    let probe = found.join(format!("{PLACE_MARK}-{:08x}", rand::random::<u32>()));
    std::fs::create_dir(&probe).map_err(|_| not_writable())?;
    crate::logging::note_failure("worktree place probe", std::fs::remove_dir(&probe));
    if !is_there(&found) {
        std::fs::write(found.join(PLACE_MARK), b"").map_err(|_| not_writable())?;
    }
    Ok(found)
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WorktreePlace {
    pub path: Option<String>,
    pub is_there: bool,
    pub has_lost_mark: bool,
    pub default_path: Option<String>,
}

fn joined<T>(result: Result<T, tauri::Error>) -> Result<T, WorktreeError> {
    result.map_err(|error| WorktreeError::Io(std::io::Error::other(error.to_string())))
}

fn present_place() -> WorktreePlace {
    let chosen = known_places().chosen;
    WorktreePlace {
        is_there: chosen.as_deref().map(is_there).unwrap_or(true),
        has_lost_mark: chosen.as_deref().is_some_and(has_lost_mark),
        path: chosen.map(|place| place.to_string_lossy().into_owned()),
        default_path: super::root::short_root().map(|root| root.to_string_lossy().into_owned()),
    }
}

#[tauri::command]
pub async fn worktree_place() -> Result<WorktreePlace, WorktreeError> {
    joined(tauri::async_runtime::spawn_blocking(present_place).await)
}

#[tauri::command]
pub async fn worktree_place_prepare(path: String) -> Result<String, WorktreeError> {
    joined(
        tauri::async_runtime::spawn_blocking(move || {
            let data = crate::app_paths::data_dir().ok();
            prepare_place(Path::new(&path), data.as_deref())
                .map(|place| place.to_string_lossy().into_owned())
        })
        .await,
    )?
}

#[tauri::command]
pub async fn worktree_places_reload(
    db: tauri::State<'_, crate::db::Db>,
) -> Result<WorktreePlace, WorktreeError> {
    let places = stored_places(&lock_or_recover(&db.0))
        .map_err(|message| WorktreeError::Io(std::io::Error::other(message)))?;
    hold(places);
    joined(tauri::async_runtime::spawn_blocking(present_place).await)
}

#[tauri::command]
pub async fn worktree_new_parent(repo_path: String) -> Result<String, WorktreeError> {
    joined(
        tauri::async_runtime::spawn_blocking(move || {
            super::root::worktrees_parent(Path::new(&repo_path))
                .to_string_lossy()
                .into_owned()
        })
        .await,
    )
}

#[cfg(test)]
mod tests;
