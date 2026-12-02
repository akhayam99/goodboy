use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde::{Deserialize, Serialize};

use super::alerts_window::{Screen, CHIP_WIDTH};
use crate::util::lock_or_recover;

const PLACE_FILE: &str = "call-chip-place.json";
const SAME_SPOT_PX: f64 = 1.0;
const MIN_VISIBLE_X: f64 = 96.0;
const MIN_VISIBLE_Y: f64 = 40.0;
const WRITE_EVERY_MS: i64 = 1_000;

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub(crate) struct Place {
    pub x: f64,
    pub y: f64,
}

#[derive(Default)]
struct Book {
    asked: Option<Place>,
    kept: Option<Place>,
    wrote_at: i64,
    is_loaded: bool,
}

#[derive(Default)]
pub(crate) struct ChipPlace(Mutex<Book>);

fn is_same_spot(left: Place, right: Place) -> bool {
    (left.x - right.x).abs() <= SAME_SPOT_PX && (left.y - right.y).abs() <= SAME_SPOT_PX
}

pub(crate) fn is_on_a_screen(place: Place, screens: &[Screen]) -> bool {
    screens.iter().any(|screen| {
        place.x + CHIP_WIDTH > screen.x + MIN_VISIBLE_X
            && place.x < screen.x + screen.width - MIN_VISIBLE_X
            && place.y >= screen.y - MIN_VISIBLE_Y
            && place.y < screen.y + screen.height - MIN_VISIBLE_Y
    })
}

pub(crate) fn place_file_in(dir: &Path) -> PathBuf {
    dir.join(PLACE_FILE)
}

pub(crate) fn read_place(file: &Path) -> Option<Place> {
    let text = std::fs::read_to_string(file).ok()?;
    let place: Place = serde_json::from_str(&text).ok()?;
    (place.x.is_finite() && place.y.is_finite()).then_some(place)
}

pub(crate) fn write_place(file: &Path, place: Place) -> std::io::Result<()> {
    if let Some(dir) = file.parent() {
        std::fs::create_dir_all(dir)?;
    }
    let text = serde_json::to_string(&place).map_err(std::io::Error::other)?;
    std::fs::write(file, text)
}

impl ChipPlace {
    pub(crate) fn ask(&self, place: Place) {
        lock_or_recover(&self.0).asked = Some(place);
    }

    pub(crate) fn moved(&self, place: Place, now_ms: i64) -> Option<Place> {
        let mut book = lock_or_recover(&self.0);
        if book.asked.is_some_and(|asked| is_same_spot(asked, place)) {
            return None;
        }
        book.kept = Some(place);
        if now_ms - book.wrote_at < WRITE_EVERY_MS {
            return None;
        }
        book.wrote_at = now_ms;
        Some(place)
    }

    pub(crate) fn kept(&self) -> Option<Place> {
        lock_or_recover(&self.0).kept
    }

    pub(crate) fn load_once(&self, file: &Path) {
        let mut book = lock_or_recover(&self.0);
        if book.is_loaded {
            return;
        }
        book.is_loaded = true;
        if book.kept.is_none() {
            book.kept = read_place(file);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn screen() -> Screen {
        Screen {
            x: 0.0,
            y: 0.0,
            width: 1440.0,
            height: 900.0,
        }
    }

    fn scratch(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("goodboy-chip-place-{name}"));
        let _ = std::fs::remove_dir_all(&dir);
        dir
    }

    #[test]
    fn a_place_inside_a_screen_is_kept_and_one_off_every_screen_is_not() {
        assert!(is_on_a_screen(Place { x: 528.0, y: 44.0 }, &[screen()]));
        assert!(!is_on_a_screen(
            Place {
                x: 5_000.0,
                y: 44.0
            },
            &[screen()]
        ));
        assert!(!is_on_a_screen(
            Place {
                x: 528.0,
                y: 4_000.0
            },
            &[screen()]
        ));
        assert!(!is_on_a_screen(Place { x: 528.0, y: 44.0 }, &[]));
    }

    #[test]
    fn a_place_on_a_second_screen_is_kept() {
        let left = Screen {
            x: -1920.0,
            y: -120.0,
            width: 1920.0,
            height: 1080.0,
        };
        assert!(is_on_a_screen(
            Place { x: -1500.0, y: 0.0 },
            &[screen(), left]
        ));
    }

    #[test]
    fn the_spot_the_app_asked_for_is_not_a_drag() {
        let book = ChipPlace::default();
        book.ask(Place { x: 528.0, y: 44.0 });
        assert_eq!(book.moved(Place { x: 528.5, y: 44.0 }, 10_000), None);
        assert_eq!(book.kept(), None);
    }

    #[test]
    fn a_drag_is_kept_and_written_at_most_once_a_second() {
        let book = ChipPlace::default();
        book.ask(Place { x: 528.0, y: 44.0 });
        let first = Place { x: 100.0, y: 80.0 };
        assert_eq!(book.moved(first, 10_000), Some(first));
        let second = Place { x: 120.0, y: 90.0 };
        assert_eq!(book.moved(second, 10_400), None);
        assert_eq!(book.kept(), Some(second));
        let third = Place { x: 140.0, y: 95.0 };
        assert_eq!(book.moved(third, 11_200), Some(third));
    }

    #[test]
    fn a_place_survives_a_write_and_a_read() {
        let dir = scratch("roundtrip");
        let file = place_file_in(&dir);
        write_place(&file, Place { x: 12.0, y: 34.0 }).unwrap();
        assert_eq!(read_place(&file), Some(Place { x: 12.0, y: 34.0 }));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_missing_or_broken_place_file_reads_as_none() {
        let dir = scratch("broken");
        let file = place_file_in(&dir);
        assert_eq!(read_place(&file), None);
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(&file, "not json").unwrap();
        assert_eq!(read_place(&file), None);
        std::fs::write(&file, r#"{"x":1.0}"#).unwrap();
        assert_eq!(read_place(&file), None);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn the_file_is_read_once_and_a_drag_wins_over_it() {
        let dir = scratch("once");
        let file = place_file_in(&dir);
        write_place(&file, Place { x: 10.0, y: 20.0 }).unwrap();
        let book = ChipPlace::default();
        book.load_once(&file);
        assert_eq!(book.kept(), Some(Place { x: 10.0, y: 20.0 }));
        book.moved(Place { x: 50.0, y: 60.0 }, 5_000);
        write_place(&file, Place { x: 1.0, y: 2.0 }).unwrap();
        book.load_once(&file);
        assert_eq!(book.kept(), Some(Place { x: 50.0, y: 60.0 }));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
