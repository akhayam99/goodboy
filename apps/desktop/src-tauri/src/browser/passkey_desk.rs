use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde::Serialize;

use super::passkey_ceremony::{AskHost, Authenticator, PasskeyCeremony};
use super::passkey_end::AskEnd;
use super::passkey_rp::PageFrame;
use super::passkey_store::{PasskeyStore, StoreError, StoredPasskey};
use crate::util::{lock_or_recover, now_ms};

pub(crate) type IsFront = Box<dyn Fn(&str) -> bool + Send + Sync>;

const QUIET_AFTER_A_CANCEL: Duration = Duration::from_secs(2);
const CANCELS_BEFORE_ASKING: u32 = 2;
const MIN_MISS_HOLD_MS: u64 = 20_000;
const MAX_MISS_HOLD_MS: u64 = 40_000;

pub(crate) fn miss_hold() -> Duration {
    use rand::Rng;
    let mut drawn = [0u8; 2];
    rand::rng().fill_bytes(&mut drawn);
    let spread = MAX_MISS_HOLD_MS - MIN_MISS_HOLD_MS + 1;
    Duration::from_millis(MIN_MISS_HOLD_MS + u64::from(u16::from_le_bytes(drawn)) % spread)
}

#[derive(Clone, Copy)]
pub(crate) struct Pace {
    pub(crate) quiet: Duration,
    pub(crate) miss_hold: fn() -> Duration,
}

impl Pace {
    #[cfg_attr(not(target_os = "macos"), allow(dead_code))]
    pub(crate) fn real() -> Self {
        Self {
            quiet: QUIET_AFTER_A_CANCEL,
            miss_hold,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Gate {
    Open,
    TooSoon,
    Repeated,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct Entry {
    pub(crate) gate: Gate,
    pub(crate) document: u64,
}

struct Document {
    serial: u64,
    cancels: u32,
    quiet_since: Option<Instant>,
    is_frame_noticed: bool,
}

#[derive(Default)]
struct Documents {
    last_serial: u64,
    by_tab: HashMap<String, Document>,
}

impl Documents {
    fn of(&mut self, tab_id: &str) -> &mut Document {
        self.last_serial += 1;
        let serial = self.last_serial;
        self.by_tab
            .entry(tab_id.to_string())
            .or_insert_with(|| Document {
                serial,
                cancels: 0,
                quiet_since: None,
                is_frame_noticed: false,
            })
    }

    fn same(&mut self, tab_id: &str, serial: u64) -> Option<&mut Document> {
        self.by_tab
            .get_mut(tab_id)
            .filter(|document| document.serial == serial)
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PasskeyRow {
    pub(crate) credential_id: String,
    pub(crate) site: String,
    pub(crate) account: String,
    pub(crate) created_ms: i64,
}

fn row_of(passkey: StoredPasskey) -> PasskeyRow {
    PasskeyRow {
        credential_id: passkey.credential_id,
        site: passkey.rp_id,
        account: passkey.user_name,
        created_ms: passkey.created_ms,
    }
}

struct Active {
    tab_id: String,
    ask: u64,
    end: Arc<AskEnd>,
}

pub(crate) struct DeskParts {
    pub(crate) store: PasskeyStore,
    pub(crate) authenticator: Arc<dyn Authenticator>,
    pub(crate) is_public_suffix: fn(&str) -> bool,
    pub(crate) is_front: IsFront,
    pub(crate) pace: Pace,
}

pub(crate) struct PasskeyDesk {
    parts: DeskParts,
    active: Mutex<Option<Active>>,
    documents: Mutex<Documents>,
}

impl PasskeyDesk {
    pub(crate) fn of(parts: DeskParts) -> Self {
        Self {
            parts,
            active: Mutex::new(None),
            documents: Mutex::new(Documents::default()),
        }
    }

    pub(crate) fn miss_hold(&self) -> Duration {
        (self.parts.pace.miss_hold)()
    }

    pub(crate) fn enter(&self, tab_id: &str, now: Instant) -> Entry {
        let mut documents = lock_or_recover(&self.documents);
        let document = documents.of(tab_id);
        let is_too_soon = document
            .quiet_since
            .is_some_and(|since| now.saturating_duration_since(since) < self.parts.pace.quiet);
        let gate = match (is_too_soon, document.cancels >= CANCELS_BEFORE_ASKING) {
            (true, _) => Gate::TooSoon,
            (false, true) => Gate::Repeated,
            (false, false) => Gate::Open,
        };
        Entry {
            gate,
            document: document.serial,
        }
    }

    pub(crate) fn cancelled(&self, tab_id: &str, document: u64, now: Instant) {
        if let Some(same) = lock_or_recover(&self.documents).same(tab_id, document) {
            same.cancels += 1;
            same.quiet_since = Some(now);
        }
    }

    pub(crate) fn turned_down(&self, tab_id: &str, document: u64, now: Instant) {
        if let Some(same) = lock_or_recover(&self.documents).same(tab_id, document) {
            same.quiet_since = Some(now);
        }
    }

    pub(crate) fn succeeded(&self, tab_id: &str, document: u64) {
        if let Some(same) = lock_or_recover(&self.documents).same(tab_id, document) {
            same.cancels = 0;
            same.quiet_since = None;
        }
    }

    pub(crate) fn is_first_frame_ask(&self, tab_id: &str) -> bool {
        let mut documents = lock_or_recover(&self.documents);
        let document = documents.of(tab_id);
        let is_first = !document.is_frame_noticed;
        document.is_frame_noticed = true;
        is_first
    }

    pub(crate) fn new_document(&self, tab_id: &str) {
        lock_or_recover(&self.documents).by_tab.remove(tab_id);
        self.end_tab(tab_id);
    }

    pub(crate) fn is_front(&self, window_label: &str) -> bool {
        (self.parts.is_front)(window_label)
    }

    pub(crate) fn is_offered(&self, frame: &PageFrame) -> bool {
        frame.is_main
            && frame.is_secure(cfg!(debug_assertions))
            && self.parts.authenticator.is_available()
    }

    pub(crate) fn ceremony<'a>(
        &'a self,
        end: &'a AskEnd,
        host: &'a dyn AskHost,
    ) -> PasskeyCeremony<'a> {
        PasskeyCeremony {
            store: &self.parts.store,
            authenticator: self.parts.authenticator.as_ref(),
            end,
            host,
            is_public_suffix: &self.parts.is_public_suffix,
            allows_loopback: cfg!(debug_assertions),
            now_ms: now_ms(),
        }
    }

    pub(crate) fn begin(&self, tab_id: &str, ask: u64) -> Option<Arc<AskEnd>> {
        let mut active = lock_or_recover(&self.active);
        if active.is_some() {
            return None;
        }
        let end = Arc::new(AskEnd::default());
        *active = Some(Active {
            tab_id: tab_id.to_string(),
            ask,
            end: Arc::clone(&end),
        });
        Some(end)
    }

    pub(crate) fn finish(&self, end: &Arc<AskEnd>) {
        let mut active = lock_or_recover(&self.active);
        if active
            .as_ref()
            .is_some_and(|current| Arc::ptr_eq(&current.end, end))
        {
            *active = None;
        }
        drop(active);
        end.end();
    }

    fn end_where(&self, matches: impl Fn(&Active) -> bool) -> bool {
        let end = lock_or_recover(&self.active)
            .as_ref()
            .filter(|current| matches(current))
            .map(|current| Arc::clone(&current.end));
        let Some(end) = end else {
            return false;
        };
        end.end();
        true
    }

    pub(crate) fn end_tab(&self, tab_id: &str) -> bool {
        self.end_where(|current| current.tab_id == tab_id)
    }

    pub(crate) fn abort(&self, tab_id: &str, ask: u64) -> bool {
        self.end_where(|current| current.tab_id == tab_id && current.ask == ask)
    }

    fn end_of(&self, tab_id: &str) -> Option<Arc<AskEnd>> {
        lock_or_recover(&self.active)
            .as_ref()
            .filter(|current| current.tab_id == tab_id)
            .map(|current| Arc::clone(&current.end))
    }

    pub(crate) fn choose(&self, tab_id: &str, credential_id: &str) -> bool {
        let Some(end) = self.end_of(tab_id) else {
            return false;
        };
        end.choose(credential_id);
        true
    }

    pub(crate) fn resume(&self, tab_id: &str) -> bool {
        let Some(end) = self.end_of(tab_id) else {
            return false;
        };
        end.resume();
        true
    }

    pub(crate) fn rows(&self) -> Result<Vec<PasskeyRow>, StoreError> {
        Ok(self.parts.store.list()?.into_iter().map(row_of).collect())
    }

    pub(crate) fn remove(&self, credential_id: &str) -> Result<Vec<PasskeyRow>, StoreError> {
        let kept = self.parts.store.remove(credential_id)?;
        Ok(kept.into_iter().map(row_of).collect())
    }
}

#[cfg(target_os = "macos")]
pub(crate) struct ChipAuthenticator;

#[cfg(target_os = "macos")]
mod chip {
    use super::super::passkey_ceremony::{Authenticator, KeyFailure, MadeKey, SignAsk};
    use super::ChipAuthenticator;
    use crate::platform::passkey_enclave::{
        can_verify_the_owner, is_cancel, make_touch_key, sign, Signing,
    };

    fn failure_of(code: i64) -> KeyFailure {
        if is_cancel(code) {
            return KeyFailure::Cancelled;
        }
        KeyFailure::Failed(code)
    }

    impl Authenticator for ChipAuthenticator {
        fn is_available(&self) -> bool {
            can_verify_the_owner()
        }

        fn make_key(&self) -> Result<MadeKey, KeyFailure> {
            make_touch_key()
                .map(|(blob, public_point)| MadeKey { blob, public_point })
                .map_err(failure_of)
        }

        fn sign(&self, ask: SignAsk<'_>) -> Result<Vec<u8>, KeyFailure> {
            let signed = sign(Signing {
                blob: ask.blob,
                message: ask.message,
                reason: ask.reason,
                on_prompt: &|hook| ask.end.on_end(hook),
            });
            ask.end.forget_hook();
            signed.map_err(failure_of)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::super::passkey_ceremony::test_support::{listed, page, SoftAuthenticator, Touch};
    use super::super::passkey_store::test_support::{passkey, scratch_store};
    use super::*;

    fn desk() -> PasskeyDesk {
        PasskeyDesk::of(DeskParts {
            store: scratch_store(),
            authenticator: Arc::new(SoftAuthenticator::with(Touch::Given)),
            is_public_suffix: listed,
            is_front: Box::new(|_| true),
            pace: Pace::real(),
        })
    }

    fn gate(desk: &PasskeyDesk, tab_id: &str, now: Instant) -> Gate {
        desk.enter(tab_id, now).gate
    }

    #[test]
    fn a_cancel_keeps_the_same_document_quiet_for_two_seconds() {
        let desk = desk();
        let start = Instant::now();
        let entry = desk.enter("a", start);
        assert_eq!(entry.gate, Gate::Open);
        desk.cancelled("a", entry.document, start);
        assert_eq!(
            gate(&desk, "a", start + Duration::from_millis(1_999)),
            Gate::TooSoon
        );
        assert_eq!(gate(&desk, "a", start + Duration::from_secs(2)), Gate::Open);
        assert_eq!(gate(&desk, "b", start), Gate::Open);
    }

    #[test]
    fn two_cancels_in_one_document_make_the_next_ask_wait_for_the_person() {
        let desk = desk();
        let start = Instant::now();
        let later = start + Duration::from_secs(10);
        let entry = desk.enter("a", start);
        desk.cancelled("a", entry.document, start);
        assert_eq!(gate(&desk, "a", later), Gate::Open);
        desk.cancelled("a", entry.document, start);
        assert_eq!(gate(&desk, "a", later), Gate::Repeated);
        assert_eq!(gate(&desk, "a", start), Gate::TooSoon);
        desk.turned_down("a", entry.document, later);
        assert_eq!(gate(&desk, "a", later), Gate::TooSoon);
        assert_eq!(
            gate(&desk, "a", later + Duration::from_secs(2)),
            Gate::Repeated
        );
    }

    #[test]
    fn a_success_or_a_new_document_starts_the_count_again() {
        let desk = desk();
        let start = Instant::now();
        let entry = desk.enter("a", start);
        desk.cancelled("a", entry.document, start);
        desk.cancelled("a", entry.document, start);
        desk.succeeded("a", entry.document);
        assert_eq!(gate(&desk, "a", start), Gate::Open);
        desk.cancelled("a", entry.document, start);
        desk.cancelled("a", entry.document, start);
        desk.new_document("a");
        let next = desk.enter("a", start);
        assert_eq!(next.gate, Gate::Open);
        assert_ne!(next.document, entry.document);
    }

    #[test]
    fn a_cancel_that_ends_after_the_document_left_counts_for_nobody() {
        let desk = desk();
        let start = Instant::now();
        let old = desk.enter("a", start);
        desk.new_document("a");
        let new = desk.enter("a", start);
        desk.cancelled("a", old.document, start);
        desk.cancelled("a", old.document, start);
        desk.turned_down("a", old.document, start);
        assert_eq!(gate(&desk, "a", start), Gate::Open);
        desk.succeeded("a", old.document);
        desk.cancelled("a", new.document, start);
        assert_eq!(gate(&desk, "a", start), Gate::TooSoon);
    }

    #[test]
    fn a_new_document_ends_the_ask_of_its_tab() {
        let desk = desk();
        let end = desk.begin("a", 1).expect("the desk is free");
        desk.new_document("b");
        assert!(!end.is_ended());
        desk.new_document("a");
        assert!(end.is_ended());
    }

    #[test]
    fn an_inner_frame_is_noticed_once_per_document() {
        let desk = desk();
        assert!(desk.is_first_frame_ask("a"));
        assert!(!desk.is_first_frame_ask("a"));
        assert!(desk.is_first_frame_ask("b"));
        desk.new_document("a");
        assert!(desk.is_first_frame_ask("a"));
    }

    #[test]
    fn a_miss_is_held_for_twenty_to_forty_seconds_and_not_always_the_same() {
        let holds: Vec<Duration> = (0..64).map(|_| miss_hold()).collect();
        assert!(holds
            .iter()
            .all(|hold| (Duration::from_secs(20)..=Duration::from_secs(40)).contains(hold)));
        assert!(holds.iter().any(|hold| *hold != holds[0]));
        assert_eq!(Pace::real().quiet, Duration::from_secs(2));
    }

    #[test]
    fn asking_again_reaches_only_the_tab_that_waits() {
        let desk = desk();
        assert!(!desk.resume("a"));
        let end = desk.begin("a", 1).expect("the desk is free");
        assert!(!desk.resume("b"));
        assert!(desk.resume("a"));
        assert!(end.wait_resume());
    }

    #[test]
    fn one_ask_at_a_time_for_the_whole_app() {
        let desk = desk();
        let first = desk.begin("a", 1).expect("the desk is free");
        assert!(desk.begin("a", 2).is_none());
        assert!(desk.begin("b", 1).is_none());
        desk.finish(&first);
        assert!(first.is_ended());
        assert!(desk.begin("b", 1).is_some());
    }

    #[test]
    fn finishing_an_old_ask_does_not_free_the_desk_of_a_newer_one() {
        let desk = desk();
        let first = desk.begin("a", 1).expect("the desk is free");
        desk.finish(&first);
        let second = desk.begin("b", 1).expect("the desk is free");
        desk.finish(&first);
        assert!(desk.begin("c", 1).is_none());
        assert!(!second.is_ended());
    }

    #[test]
    fn a_tab_ends_only_its_own_ask() {
        let desk = desk();
        let end = desk.begin("a", 1).expect("the desk is free");
        assert!(!desk.end_tab("b"));
        assert!(!end.is_ended());
        assert!(desk.end_tab("a"));
        assert!(end.is_ended());
        assert!(desk.begin("b", 1).is_none());
    }

    #[test]
    fn a_page_aborts_only_the_ask_it_made() {
        let desk = desk();
        let end = desk.begin("a", 7).expect("the desk is free");
        assert!(!desk.abort("a", 6));
        assert!(!desk.abort("b", 7));
        assert!(!end.is_ended());
        assert!(desk.abort("a", 7));
        assert!(end.is_ended());
    }

    #[test]
    fn a_choice_reaches_only_the_tab_that_asks() {
        let desk = desk();
        assert!(!desk.choose("a", "one"));
        let end = desk.begin("a", 1).expect("the desk is free");
        assert!(!desk.choose("b", "one"));
        assert!(desk.choose("a", "one"));
        assert_eq!(end.wait_choice(), Some("one".to_string()));
    }

    #[test]
    fn lists_rows_without_the_key_and_removes_one() {
        let desk = desk();
        desk.parts
            .store
            .add(passkey("one", "harborline.test", "dana"))
            .unwrap();
        desk.parts
            .store
            .add(passkey("two", "northwind.test", "mara"))
            .unwrap();
        let rows = desk.rows().unwrap();
        assert_eq!(
            rows[0],
            PasskeyRow {
                credential_id: "one".to_string(),
                site: "harborline.test".to_string(),
                account: "dana@harborline.test".to_string(),
                created_ms: 1_800_000_000_000,
            }
        );
        let wire = serde_json::to_string(&rows).unwrap();
        assert!(!wire.contains("a2V5"));
        assert!(!wire.contains("userHandle"));
        let kept = desk.remove("one").unwrap();
        assert_eq!(kept.len(), 1);
        assert_eq!(kept[0].site, "northwind.test");
    }

    #[test]
    fn offers_the_platform_authenticator_only_to_a_secure_main_frame() {
        let desk = desk();
        assert!(desk.is_offered(&page("harborline.test")));
        let mut frame = page("harborline.test");
        frame.is_main = false;
        assert!(!desk.is_offered(&frame));
        let mut plain = page("harborline.test");
        plain.scheme = "http".to_string();
        assert!(!desk.is_offered(&plain));
        let mut without = SoftAuthenticator::with(Touch::Given);
        without.is_available = false;
        let bare = PasskeyDesk::of(DeskParts {
            store: scratch_store(),
            authenticator: Arc::new(without),
            is_public_suffix: listed,
            is_front: Box::new(|_| true),
            pace: Pace::real(),
        });
        assert!(!bare.is_offered(&page("harborline.test")));
    }
}
