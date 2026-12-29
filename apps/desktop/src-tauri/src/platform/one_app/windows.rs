use std::io;
use std::os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle, RawHandle};
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, OnceLock};
use std::time::{Duration, Instant};

use sha2::{Digest, Sha256};
use tauri::AppHandle;
use windows_sys::Win32::Foundation::{WAIT_ABANDONED_0, WAIT_OBJECT_0};
use windows_sys::Win32::System::Threading::{
    CreateEventW, CreateMutexW, ReleaseMutex, ResetEvent, SetEvent, WaitForMultipleObjects,
    WaitForSingleObject, INFINITE,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    AllowSetForegroundWindow, MessageBoxW, ASFW_ANY, MB_ICONINFORMATION, MB_OK,
};

const ANSWER_LIMIT: Duration = Duration::from_secs(20);
const ASK_AGAIN: Duration = Duration::from_millis(500);
const NO_ANSWER: &str = "Goodboy is open already, but it does not answer. End Goodboy in Task Manager, then open it again.";

const NOT_REACHED: &str = "Goodboy is open already, as administrator. Use the window that is open, or close it and open Goodboy again.";
const NOT_STARTED: &str = "Goodboy couldn't start. Restart the PC, then open it again.";

fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain(std::iter::once(0)).collect()
}

fn owned(raw: RawHandle) -> io::Result<OwnedHandle> {
    if raw.is_null() {
        return Err(io::Error::last_os_error());
    }
    Ok(unsafe { OwnedHandle::from_raw_handle(raw) })
}

fn name_of(database: &Path) -> String {
    let told = database.to_string_lossy().to_lowercase();
    format!("goodboy-{:x}", Sha256::digest(told.as_bytes()))
}

struct Signals {
    place: OwnedHandle,
    ask: OwnedHandle,
    answer: OwnedHandle,
}

impl Signals {
    fn open(name: &str) -> io::Result<Self> {
        let event = |role: &str| {
            let name = wide(&format!("Local\\{name}-{role}"));
            owned(unsafe { CreateEventW(std::ptr::null(), 0, 0, name.as_ptr()) })
        };
        let place = wide(&format!("Local\\{name}"));
        Ok(Self {
            place: owned(unsafe { CreateMutexW(std::ptr::null(), 0, place.as_ptr()) })?,
            ask: event("ask")?,
            answer: event("answer")?,
        })
    }

    fn has_place(&self) -> bool {
        let seen = unsafe { WaitForSingleObject(self.place.as_raw_handle(), 0) };
        matches!(seen, WAIT_OBJECT_0 | WAIT_ABANDONED_0)
    }

    fn ask_the_first(&self, limit: Duration) -> Asked {
        let until = Instant::now() + limit;
        let both = [self.place.as_raw_handle(), self.answer.as_raw_handle()];
        let pause = u32::try_from(ASK_AGAIN.as_millis()).unwrap_or(INFINITE);
        unsafe { ResetEvent(self.answer.as_raw_handle()) };
        while Instant::now() < until {
            unsafe { SetEvent(self.ask.as_raw_handle()) };
            match unsafe { WaitForMultipleObjects(2, both.as_ptr(), 0, pause) } {
                WAIT_OBJECT_0 | WAIT_ABANDONED_0 => return Asked::PlaceIsFree,
                seen if seen == WAIT_OBJECT_0 + 1 => return Asked::Answered,
                _ => {}
            }
        }
        Asked::Silent
    }
}

enum Asked {
    PlaceIsFree,
    Answered,
    Silent,
}

enum Taken {
    First(Held),
    Shown,
    Silent,
}

type Show = Box<dyn Fn() -> bool + Send>;

struct Held {
    signals: Arc<Signals>,
    is_leaving: Arc<AtomicBool>,
}

impl Held {
    fn hold(signals: Signals, show: Show) -> Self {
        unsafe {
            ResetEvent(signals.ask.as_raw_handle());
            ResetEvent(signals.answer.as_raw_handle());
        }
        let held = Self {
            signals: Arc::new(signals),
            is_leaving: Arc::new(AtomicBool::new(false)),
        };
        held.answer_others(show);
        held
    }

    fn answer_others(&self, show: Show) {
        let signals = Arc::clone(&self.signals);
        let is_leaving = Arc::clone(&self.is_leaving);
        std::thread::spawn(move || loop {
            let seen = unsafe { WaitForSingleObject(signals.ask.as_raw_handle(), INFINITE) };
            if seen != WAIT_OBJECT_0 || is_leaving.load(Ordering::SeqCst) {
                return;
            }
            if show() {
                unsafe { SetEvent(signals.answer.as_raw_handle()) };
            }
        });
    }

    fn leave(&self) {
        if self.is_leaving.swap(true, Ordering::SeqCst) {
            return;
        }
        unsafe { ReleaseMutex(self.signals.place.as_raw_handle()) };
    }
}

pub(crate) struct Place {
    held: Held,
    app: Arc<OnceLock<AppHandle>>,
}

impl Place {
    pub(crate) fn is_drawn_by(&self, app: &AppHandle) {
        let _ = self.app.set(app.clone());
    }

    pub(crate) fn leave(&self) {
        self.held.leave();
    }
}

fn take_named(name: &str, limit: Duration, show: Show) -> io::Result<Taken> {
    let signals = Signals::open(name)?;
    if signals.has_place() {
        return Ok(Taken::First(Held::hold(signals, show)));
    }
    unsafe { AllowSetForegroundWindow(ASFW_ANY) };
    Ok(match signals.ask_the_first(limit) {
        Asked::PlaceIsFree => Taken::First(Held::hold(signals, show)),
        Asked::Answered => Taken::Shown,
        Asked::Silent => Taken::Silent,
    })
}

fn reason_of(error: &io::Error) -> &'static str {
    match error.kind() {
        io::ErrorKind::PermissionDenied => NOT_REACHED,
        _ => NOT_STARTED,
    }
}

fn say(sentence: &str) {
    let (text, title) = (wide(sentence), wide("Goodboy"));
    unsafe {
        MessageBoxW(
            std::ptr::null_mut(),
            text.as_ptr(),
            title.as_ptr(),
            MB_OK | MB_ICONINFORMATION,
        )
    };
}

pub(crate) fn take(database: &Path) -> Option<Place> {
    let app: Arc<OnceLock<AppHandle>> = Arc::new(OnceLock::new());
    let drawn_by = Arc::clone(&app);
    let show = Box::new(move || match drawn_by.get() {
        Some(app) => crate::window_close::reveal_front(app),
        None => true,
    });
    match take_named(&name_of(database), ANSWER_LIMIT, show) {
        Ok(Taken::First(held)) => Some(Place { held, app }),
        Ok(Taken::Shown) => None,
        Ok(Taken::Silent) => {
            say(NO_ANSWER);
            None
        }
        Err(error) => {
            say(reason_of(&error));
            None
        }
    }
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::AtomicUsize;
    use std::thread;

    use super::*;

    const LIMIT: Duration = Duration::from_secs(10);

    fn fresh_name() -> String {
        format!("goodboy-test-{}", crate::util::uuid_v4())
    }

    fn first(name: &str, show: impl Fn() -> bool + Send + 'static) -> Held {
        match take_named(name, LIMIT, Box::new(show)).expect("the signals") {
            Taken::First(place) => place,
            Taken::Shown | Taken::Silent => panic!("the place was taken"),
        }
    }

    fn start_again(name: &str, limit: Duration) -> thread::JoinHandle<&'static str> {
        let name = name.to_string();
        thread::spawn(move || match take_named(&name, limit, Box::new(|| true)) {
            Ok(Taken::First(place)) => {
                place.leave();
                "first"
            }
            Ok(Taken::Shown) => "shown",
            Ok(Taken::Silent) => "silent",
            Err(_) => "refused",
        })
    }

    #[test]
    fn each_database_has_a_place_of_its_own_however_its_path_is_written() {
        let one = name_of(Path::new(r"C:\Users\Rowan\.goodboy\goodboy.db"));

        assert_eq!(
            one,
            name_of(Path::new(r"c:\users\rowan\.goodboy\goodboy.db"))
        );
        assert_ne!(
            one,
            name_of(Path::new(r"C:\Users\Rowan\.goodboy\goodboy-dev.db"))
        );
        assert!(!one.contains('\\'));
    }

    #[test]
    fn a_second_start_shows_the_first_and_ends() {
        let name = fresh_name();
        let shown = Arc::new(AtomicUsize::new(0));
        let counter = Arc::clone(&shown);
        let place = first(&name, move || {
            counter.fetch_add(1, Ordering::SeqCst);
            true
        });

        let others: Vec<_> = (0..3).map(|_| start_again(&name, LIMIT)).collect();
        for other in others {
            assert_eq!(other.join().expect("a second start"), "shown");
        }
        assert!(shown.load(Ordering::SeqCst) >= 1);
        place.leave();
    }

    #[test]
    fn a_start_while_the_first_is_closing_waits_and_then_opens() {
        let name = fresh_name();
        let place = first(&name, || false);

        let other = start_again(&name, LIMIT);
        thread::sleep(Duration::from_secs(1));
        assert!(!other.is_finished(), "it waits while the first still ends");
        place.leave();

        assert_eq!(other.join().expect("a second start"), "first");
    }

    #[test]
    fn a_first_that_ended_without_a_word_leaves_its_place() {
        let name = fresh_name();
        let crashed = name.clone();
        thread::spawn(move || std::mem::forget(first(&crashed, || true)))
            .join()
            .expect("the first");

        assert_eq!(start_again(&name, LIMIT).join().expect("a start"), "first");
    }

    #[test]
    fn a_place_held_by_an_administrator_is_never_called_stuck() {
        let refused = io::Error::from_raw_os_error(5);

        assert_eq!(reason_of(&refused), NOT_REACHED);
        assert_eq!(reason_of(&io::Error::from_raw_os_error(8)), NOT_STARTED);
    }

    #[test]
    fn a_first_that_never_answers_keeps_the_second_out() {
        let name = fresh_name();
        let place = first(&name, || false);

        let other = start_again(&name, Duration::from_millis(700));

        assert_eq!(other.join().expect("a second start"), "silent");
        place.leave();
    }
}
