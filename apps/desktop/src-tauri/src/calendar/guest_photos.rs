use std::collections::{HashMap, HashSet};
use std::sync::Mutex;

use base64::engine::general_purpose::STANDARD;
use base64::Engine;

use super::error::CalendarError;
use super::event::{AccessState, GuestPhoto, GuestPhotosRequest};

const JPEG_MAGIC: [u8; 3] = [0xFF, 0xD8, 0xFF];
const PNG_MAGIC: [u8; 4] = [0x89, 0x50, 0x4E, 0x47];

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct RawPhoto {
    pub name: String,
    pub bytes: Vec<u8>,
}

pub(crate) trait ContactBook {
    fn access(&self) -> AccessState;
    fn request_access(&self) -> AccessState;
    fn photos(&self, identifier: &str, start_ms: i64, end_ms: i64) -> Vec<RawPhoto>;
}

#[derive(Default)]
pub(crate) struct PhotoCache {
    entries: Mutex<HashMap<String, Vec<GuestPhoto>>>,
}

impl PhotoCache {
    fn get(&self, event_id: &str) -> Option<Vec<GuestPhoto>> {
        self.entries.lock().ok()?.get(event_id).cloned()
    }

    fn put(&self, event_id: &str, photos: &[GuestPhoto]) {
        if let Ok(mut entries) = self.entries.lock() {
            entries.insert(event_id.to_string(), photos.to_vec());
        }
    }
}

#[cfg(any(target_os = "macos", test))]
pub(crate) fn contacts_access_of(status: isize) -> AccessState {
    match status {
        0 => AccessState::NotDetermined,
        1 => AccessState::Restricted,
        3 | 4 => AccessState::Granted,
        _ => AccessState::Denied,
    }
}

fn mime_of(bytes: &[u8]) -> Option<&'static str> {
    if bytes.starts_with(&JPEG_MAGIC) {
        return Some("image/jpeg");
    }
    if bytes.starts_with(&PNG_MAGIC) {
        return Some("image/png");
    }
    None
}

fn data_uri_of(bytes: &[u8]) -> Option<String> {
    let mime = mime_of(bytes)?;
    Some(format!("data:{mime};base64,{}", STANDARD.encode(bytes)))
}

fn identifier_of(request: &GuestPhotosRequest) -> Option<&str> {
    let rest = request
        .event_id
        .strip_prefix(request.source_id.as_str())?
        .strip_prefix(':')?;
    let identifier = rest.strip_suffix(format!(":{}", request.start).as_str())?;
    (!identifier.is_empty()).then_some(identifier)
}

fn require_access(book: &dyn ContactBook) -> Result<(), CalendarError> {
    match book.access() {
        AccessState::Granted => Ok(()),
        AccessState::Unsupported => Err(CalendarError::Unsupported),
        _ => Err(CalendarError::NoAccess),
    }
}

pub(crate) fn request_contacts_access(book: &dyn ContactBook) -> AccessState {
    match book.access() {
        AccessState::NotDetermined => book.request_access(),
        known => known,
    }
}

pub(crate) fn photos_of(
    request: &GuestPhotosRequest,
    book: &dyn ContactBook,
    cache: &PhotoCache,
) -> Result<Vec<GuestPhoto>, CalendarError> {
    require_access(book)?;
    let identifier = identifier_of(request).ok_or_else(|| {
        CalendarError::Refused("the event key does not belong to that calendar".to_string())
    })?;
    if let Some(cached) = cache.get(&request.event_id) {
        return Ok(cached);
    }
    let end_ms = request.end.max(request.start.saturating_add(1));
    let mut seen = HashSet::new();
    let photos: Vec<GuestPhoto> = book
        .photos(identifier, request.start, end_ms)
        .into_iter()
        .filter(|raw| seen.insert(raw.name.clone()))
        .filter_map(|raw| {
            Some(GuestPhoto {
                photo: data_uri_of(&raw.bytes)?,
                name: raw.name,
            })
        })
        .collect();
    cache.put(&request.event_id, &photos);
    Ok(photos)
}

pub(crate) struct NativeBook;

#[cfg(target_os = "macos")]
impl ContactBook for NativeBook {
    fn access(&self) -> AccessState {
        contacts_access_of(crate::platform::contacts::authorization_status())
    }

    fn request_access(&self) -> AccessState {
        crate::platform::contacts::request_access(std::time::Duration::from_secs(300));
        self.access()
    }

    fn photos(&self, identifier: &str, start_ms: i64, end_ms: i64) -> Vec<RawPhoto> {
        crate::platform::event_kit::guest_photos(identifier, start_ms, end_ms)
    }
}

#[cfg(not(target_os = "macos"))]
impl ContactBook for NativeBook {
    fn access(&self) -> AccessState {
        AccessState::Unsupported
    }

    fn request_access(&self) -> AccessState {
        AccessState::Unsupported
    }

    fn photos(&self, _identifier: &str, _start_ms: i64, _end_ms: i64) -> Vec<RawPhoto> {
        Vec::new()
    }
}

#[cfg(test)]
pub(crate) mod test_support {
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Mutex;

    use super::*;

    pub(crate) struct FakeBook {
        pub state: Mutex<AccessState>,
        pub answer: AccessState,
        pub photos: Vec<RawPhoto>,
        pub requests: AtomicUsize,
        pub reads: AtomicUsize,
    }

    impl FakeBook {
        pub(crate) fn with(state: AccessState) -> Self {
            Self {
                state: Mutex::new(state),
                answer: AccessState::Granted,
                photos: Vec::new(),
                requests: AtomicUsize::new(0),
                reads: AtomicUsize::new(0),
            }
        }

        pub(crate) fn request_count(&self) -> usize {
            self.requests.load(Ordering::SeqCst)
        }

        pub(crate) fn read_count(&self) -> usize {
            self.reads.load(Ordering::SeqCst)
        }
    }

    impl ContactBook for FakeBook {
        fn access(&self) -> AccessState {
            *self.state.lock().unwrap()
        }

        fn request_access(&self) -> AccessState {
            self.requests.fetch_add(1, Ordering::SeqCst);
            *self.state.lock().unwrap() = self.answer;
            self.answer
        }

        fn photos(&self, _identifier: &str, _start_ms: i64, _end_ms: i64) -> Vec<RawPhoto> {
            self.reads.fetch_add(1, Ordering::SeqCst);
            self.photos.clone()
        }
    }

    pub(crate) fn jpeg(name: &str) -> RawPhoto {
        RawPhoto {
            name: name.to_string(),
            bytes: vec![0xFF, 0xD8, 0xFF, 0xE0, 0x01],
        }
    }
}

#[cfg(test)]
mod tests {
    use super::test_support::{jpeg, FakeBook};
    use super::*;

    fn request(event_id: &str) -> GuestPhotosRequest {
        GuestPhotosRequest {
            source_id: "mac".to_string(),
            event_id: event_id.to_string(),
            start: 1_000,
            end: 2_000,
        }
    }

    #[test]
    fn the_contacts_codes_map_to_access_states() {
        assert_eq!(contacts_access_of(0), AccessState::NotDetermined);
        assert_eq!(contacts_access_of(1), AccessState::Restricted);
        assert_eq!(contacts_access_of(2), AccessState::Denied);
        assert_eq!(contacts_access_of(3), AccessState::Granted);
        assert_eq!(contacts_access_of(4), AccessState::Granted);
    }

    #[test]
    fn contacts_are_asked_only_while_never_decided() {
        let book = FakeBook::with(AccessState::NotDetermined);
        assert_eq!(request_contacts_access(&book), AccessState::Granted);
        assert_eq!(book.request_count(), 1);
        assert_eq!(request_contacts_access(&book), AccessState::Granted);
        assert_eq!(book.request_count(), 1);

        for state in [AccessState::Denied, AccessState::Restricted] {
            let refused = FakeBook::with(state);
            assert_eq!(request_contacts_access(&refused), state);
            assert_eq!(refused.request_count(), 0);
        }
    }

    #[test]
    fn reading_photos_without_access_is_refused_and_never_asks_or_reads() {
        for state in [
            AccessState::NotDetermined,
            AccessState::Denied,
            AccessState::Restricted,
        ] {
            let book = FakeBook::with(state);
            let cache = PhotoCache::default();
            assert_eq!(
                photos_of(&request("mac:abc:1000"), &book, &cache),
                Err(CalendarError::NoAccess)
            );
            assert_eq!(book.request_count(), 0);
            assert_eq!(book.read_count(), 0);
        }
        let book = FakeBook::with(AccessState::Unsupported);
        assert_eq!(
            photos_of(&request("mac:abc:1000"), &book, &PhotoCache::default()),
            Err(CalendarError::Unsupported)
        );
    }

    #[test]
    fn photos_come_back_as_data_uris_and_a_guest_with_no_card_is_left_out() {
        let mut book = FakeBook::with(AccessState::Granted);
        book.photos = vec![
            jpeg("Ana Acme"),
            RawPhoto {
                name: "Bo Northwind".to_string(),
                bytes: vec![0x89, 0x50, 0x4E, 0x47, 0x0D],
            },
            RawPhoto {
                name: "Teo Cascadia".to_string(),
                bytes: vec![1, 2, 3],
            },
            jpeg("Ana Acme"),
        ];
        let found = photos_of(&request("mac:abc:1000"), &book, &PhotoCache::default()).unwrap();
        assert_eq!(
            found,
            vec![
                GuestPhoto {
                    name: "Ana Acme".to_string(),
                    photo: "data:image/jpeg;base64,/9j/4AE=".to_string(),
                },
                GuestPhoto {
                    name: "Bo Northwind".to_string(),
                    photo: "data:image/png;base64,iVBORw0=".to_string(),
                },
            ]
        );
    }

    #[test]
    fn a_second_read_of_the_same_event_comes_from_memory() {
        let mut book = FakeBook::with(AccessState::Granted);
        book.photos = vec![jpeg("Ana Acme")];
        let cache = PhotoCache::default();
        let first = photos_of(&request("mac:abc:1000"), &book, &cache).unwrap();
        let second = photos_of(&request("mac:abc:1000"), &book, &cache).unwrap();
        assert_eq!(first, second);
        assert_eq!(book.read_count(), 1);
        photos_of(&request("mac:def:1000"), &book, &cache).unwrap();
        assert_eq!(book.read_count(), 2);
    }

    #[test]
    fn an_event_key_from_another_calendar_or_start_is_refused_before_any_read() {
        let book = FakeBook::with(AccessState::Granted);
        let cache = PhotoCache::default();
        for event_id in ["other:abc:1000", "mac:abc:999", "mac::1000", "abc"] {
            assert!(matches!(
                photos_of(&request(event_id), &book, &cache),
                Err(CalendarError::Refused(_))
            ));
        }
        assert_eq!(book.read_count(), 0);
    }

    #[test]
    fn an_identifier_that_holds_colons_is_kept_whole() {
        let request = request("mac:AB12:CD34:1000");
        assert_eq!(identifier_of(&request), Some("AB12:CD34"));
    }
}
