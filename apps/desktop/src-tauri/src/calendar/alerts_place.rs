use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde::{Deserialize, Serialize};

use super::alerts_window::{ChipAnchor, Screen, CHIP_WIDTH};
use crate::util::lock_or_recover;

const PLACE_FILE: &str = "call-chip-place.json";
const SAME_SPOT_PX: f64 = 1.0;
const MIN_VISIBLE_X: f64 = 96.0;
const MIN_VISIBLE_Y: f64 = 40.0;
const WRITE_EVERY_MS: i64 = 1_000;
const RESIZE_QUIET_MS: i64 = 500;

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub(crate) struct Place {
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub(crate) struct Size {
    pub width: f64,
    pub height: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub(crate) struct Kept {
    #[serde(flatten)]
    pub place: Place,
    #[serde(default, flatten, skip_serializing_if = "Option::is_none")]
    pub size: Option<Size>,
    #[serde(default, flatten, skip_serializing_if = "Option::is_none")]
    pub anchor: Option<ChipAnchor>,
}

#[derive(Default)]
struct Book {
    asked: Option<Place>,
    kept: Option<Place>,
    size: Option<Size>,
    anchor: Option<ChipAnchor>,
    written: Option<Kept>,
    wrote_at: i64,
    quiet_until: i64,
    is_loaded: bool,
    is_settled: bool,
}

impl Book {
    fn kept_now(&self) -> Option<Kept> {
        self.kept.map(|place| Kept {
            place,
            size: self.size,
            anchor: self.anchor,
        })
    }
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

fn is_real_size(size: Size) -> bool {
    size.width.is_finite() && size.height.is_finite() && size.width > 0.0 && size.height > 0.0
}

pub(crate) fn read_place(file: &Path) -> Option<Kept> {
    let text = std::fs::read_to_string(file).ok()?;
    let kept: Kept = serde_json::from_str(&text).ok()?;
    if !kept.place.x.is_finite() || !kept.place.y.is_finite() {
        return None;
    }
    Some(Kept {
        place: kept.place,
        size: kept.size.filter(|size| is_real_size(*size)),
        anchor: kept.anchor,
    })
}

pub(crate) fn write_place(file: &Path, kept: Kept) -> std::io::Result<()> {
    if let Some(dir) = file.parent() {
        std::fs::create_dir_all(dir)?;
    }
    let text = serde_json::to_string(&kept).map_err(std::io::Error::other)?;
    std::fs::write(file, text)
}

impl ChipPlace {
    pub(crate) fn ask(&self, place: Place) {
        let mut book = lock_or_recover(&self.0);
        book.asked = Some(place);
        book.is_settled = false;
    }

    pub(crate) fn settle(&self) {
        lock_or_recover(&self.0).is_settled = true;
    }

    pub(crate) fn resized(&self, place: Place, size: Size, now_ms: i64) {
        let mut book = lock_or_recover(&self.0);
        book.asked = Some(place);
        book.size = Some(size);
        book.quiet_until = now_ms + RESIZE_QUIET_MS;
        if book.kept.is_some() {
            book.kept = Some(place);
        }
    }

    pub(crate) fn take_unwritten(&self) -> Option<Kept> {
        let mut book = lock_or_recover(&self.0);
        let kept = book.kept_now()?;
        if book.written == Some(kept) {
            return None;
        }
        book.written = Some(kept);
        Some(kept)
    }

    pub(crate) fn anchor_or(&self, chosen: ChipAnchor) -> ChipAnchor {
        *lock_or_recover(&self.0).anchor.get_or_insert(chosen)
    }

    pub(crate) fn kept_now(&self) -> Option<Kept> {
        lock_or_recover(&self.0).kept_now()
    }

    pub(crate) fn moved(
        &self,
        place: Place,
        anchor: Option<ChipAnchor>,
        now_ms: i64,
    ) -> Option<Kept> {
        let mut book = lock_or_recover(&self.0);
        if !book.is_settled || now_ms < book.quiet_until {
            return None;
        }
        if book.asked.is_some_and(|asked| is_same_spot(asked, place)) {
            return None;
        }
        book.kept = Some(place);
        book.anchor = anchor.or(book.anchor);
        if now_ms - book.wrote_at < WRITE_EVERY_MS {
            return None;
        }
        book.wrote_at = now_ms;
        book.written = book.kept_now();
        book.written
    }

    pub(crate) fn load_once(&self, file: &Path) {
        let mut book = lock_or_recover(&self.0);
        if book.is_loaded {
            return;
        }
        book.is_loaded = true;
        if book.kept.is_some() {
            return;
        }
        let Some(kept) = read_place(file) else {
            return;
        };
        book.kept = Some(kept.place);
        book.size = book.size.or(kept.size);
        book.anchor = book.anchor.or(kept.anchor);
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

    fn place_of(book: &ChipPlace) -> Option<Place> {
        book.kept_now().map(|kept| kept.place)
    }

    fn only(place: Place) -> Kept {
        Kept {
            place,
            size: None,
            anchor: None,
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
        book.settle();
        assert_eq!(book.moved(Place { x: 528.5, y: 44.0 }, None, 10_000), None);
        assert_eq!(place_of(&book), None);
    }

    #[test]
    fn a_drag_is_kept_and_written_at_most_once_a_second() {
        let book = ChipPlace::default();
        book.ask(Place { x: 528.0, y: 44.0 });
        book.settle();
        let first = Place { x: 100.0, y: 80.0 };
        assert_eq!(book.moved(first, None, 10_000), Some(only(first)));
        let second = Place { x: 120.0, y: 90.0 };
        assert_eq!(book.moved(second, None, 10_400), None);
        assert_eq!(place_of(&book), Some(second));
        let third = Place { x: 140.0, y: 95.0 };
        assert_eq!(book.moved(third, None, 11_200), Some(only(third)));
    }

    #[test]
    fn a_drag_inside_the_write_window_is_flushed_by_the_trailing_write() {
        let book = ChipPlace::default();
        book.ask(Place { x: 528.0, y: 44.0 });
        book.settle();
        let first = Place { x: 100.0, y: 80.0 };
        let last = Place { x: 120.0, y: 90.0 };
        assert_eq!(book.moved(first, None, 10_000), Some(only(first)));
        assert_eq!(book.moved(last, None, 10_300), None);
        assert_eq!(book.take_unwritten(), Some(only(last)));
        assert_eq!(book.take_unwritten(), None);
    }

    #[test]
    fn a_place_already_written_is_not_flushed_again() {
        let book = ChipPlace::default();
        book.ask(Place { x: 528.0, y: 44.0 });
        book.settle();
        let first = Place { x: 100.0, y: 80.0 };
        assert_eq!(book.moved(first, None, 10_000), Some(only(first)));
        assert_eq!(book.take_unwritten(), None);
    }

    #[test]
    fn a_move_before_the_first_frame_is_the_window_settling_not_a_drag() {
        let book = ChipPlace::default();
        book.ask(Place { x: 528.0, y: 44.0 });
        let clamped = Place { x: 400.0, y: 10.0 };
        assert_eq!(book.moved(clamped, None, 10_000), None);
        assert_eq!(place_of(&book), None);
        book.settle();
        assert_eq!(book.moved(clamped, None, 12_000), Some(only(clamped)));
    }

    #[test]
    fn a_place_survives_a_write_and_a_read() {
        let dir = scratch("roundtrip");
        let file = place_file_in(&dir);
        write_place(&file, only(Place { x: 12.0, y: 34.0 })).unwrap();
        assert_eq!(read_place(&file), Some(only(Place { x: 12.0, y: 34.0 })));
        let sized = Kept {
            place: Place { x: 12.0, y: 34.0 },
            size: Some(Size {
                width: 240.0,
                height: 64.0,
            }),
            anchor: None,
        };
        write_place(&file, sized).unwrap();
        assert_eq!(read_place(&file), Some(sized));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_place_file_written_before_sizes_were_kept_still_reads() {
        let dir = scratch("old-shape");
        let file = place_file_in(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(&file, r#"{"x":12.0,"y":34.0}"#).unwrap();
        assert_eq!(read_place(&file), Some(only(Place { x: 12.0, y: 34.0 })));
        std::fs::write(&file, r#"{"x":12.0,"y":34.0,"width":0.0,"height":64.0}"#).unwrap();
        assert_eq!(read_place(&file), Some(only(Place { x: 12.0, y: 34.0 })));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_resize_moves_the_kept_place_with_the_window_and_is_not_a_drag() {
        let book = ChipPlace::default();
        book.ask(Place { x: 528.0, y: 44.0 });
        book.settle();
        let dragged = Place { x: 900.0, y: 700.0 };
        book.moved(dragged, None, 10_000);
        let after = Place {
            x: 1_044.0,
            y: 756.0,
        };
        let size = Size {
            width: 240.0,
            height: 64.0,
        };
        book.resized(after, size, 19_000);
        assert_eq!(book.moved(Place { x: 900.0, y: 756.0 }, None, 19_100), None);
        assert_eq!(book.moved(after, None, 20_000), None);
        assert_eq!(place_of(&book), Some(after));
        assert_eq!(book.kept_now().and_then(|kept| kept.size), Some(size));
        assert_eq!(
            book.take_unwritten(),
            Some(Kept {
                place: after,
                size: Some(size),
                anchor: None,
            })
        );
    }

    #[test]
    fn a_resize_keeps_no_place_for_a_window_nobody_dragged() {
        let book = ChipPlace::default();
        book.ask(Place { x: 528.0, y: 44.0 });
        book.settle();
        book.resized(
            Place { x: 600.0, y: 44.0 },
            Size {
                width: 240.0,
                height: 64.0,
            },
            10_000,
        );
        assert_eq!(place_of(&book), None);
        assert_eq!(book.take_unwritten(), None);
    }

    #[test]
    fn the_anchor_is_chosen_once_and_changes_only_with_a_drag() {
        let right = ChipAnchor {
            is_right: true,
            is_bottom: true,
        };
        let left = ChipAnchor {
            is_right: false,
            is_bottom: true,
        };
        let book = ChipPlace::default();
        book.ask(Place { x: 528.0, y: 44.0 });
        book.settle();
        assert_eq!(book.anchor_or(right), right);
        assert_eq!(book.anchor_or(left), right);
        let size = Size {
            width: 448.0,
            height: 52.0,
        };
        book.resized(Place { x: 300.0, y: 44.0 }, size, 10_000);
        assert_eq!(
            book.moved(Place { x: 300.0, y: 44.0 }, Some(left), 10_100),
            None
        );
        assert_eq!(book.anchor_or(left), right);
        let dragged = Place { x: 100.0, y: 700.0 };
        let written = book.moved(dragged, Some(left), 20_000);
        assert_eq!(book.anchor_or(right), left);
        assert_eq!(
            written,
            Some(Kept {
                place: dragged,
                size: Some(size),
                anchor: Some(left)
            })
        );
    }

    #[test]
    fn the_anchor_survives_a_write_and_a_read_and_an_old_file_has_none() {
        let dir = scratch("anchor");
        let file = place_file_in(&dir);
        let kept = Kept {
            place: Place { x: 12.0, y: 34.0 },
            size: Some(Size {
                width: 240.0,
                height: 64.0,
            }),
            anchor: Some(ChipAnchor {
                is_right: true,
                is_bottom: false,
            }),
        };
        write_place(&file, kept).unwrap();
        assert_eq!(read_place(&file), Some(kept));
        let book = ChipPlace::default();
        book.load_once(&file);
        assert_eq!(book.kept_now(), Some(kept));
        std::fs::write(&file, r#"{"x":12.0,"y":34.0,"width":240.0,"height":64.0}"#).unwrap();
        assert_eq!(read_place(&file).and_then(|kept| kept.anchor), None);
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
        write_place(&file, only(Place { x: 10.0, y: 20.0 })).unwrap();
        let book = ChipPlace::default();
        book.load_once(&file);
        book.settle();
        assert_eq!(place_of(&book), Some(Place { x: 10.0, y: 20.0 }));
        book.moved(Place { x: 50.0, y: 60.0 }, None, 5_000);
        write_place(&file, only(Place { x: 1.0, y: 2.0 })).unwrap();
        book.load_once(&file);
        assert_eq!(place_of(&book), Some(Place { x: 50.0, y: 60.0 }));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
