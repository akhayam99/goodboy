use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde::Serialize;
use serde_json::Value;

use super::passkey_ceremony::{timeout_of, AskHost, Authenticator, Notice, PasskeyCeremony};
use super::passkey_end::AskEnd;
use super::passkey_rp::{is_host_or_parent, registrable_of, PageFrame};
use super::passkey_store::{PasskeyStore, StoreError, StoredPasskey};
use super::profile::ProfileId;
use crate::util::{lock_or_recover, now_ms};

pub(crate) type IsFront = Box<dyn Fn(&str) -> bool + Send + Sync>;

const QUIET_AFTER_NO_ANSWER: Duration = Duration::from_secs(2);
const UNANSWERED_BEFORE_ASKING: u32 = 2;
const FORGOTTEN_AFTER: Duration = Duration::from_secs(300);
const REFUSAL_SHOWN_FOR: Duration = Duration::from_secs(20);
const OFFER_OWED_FOR: Duration = Duration::from_secs(600);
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
    pub(crate) refusal_shown: Duration,
    pub(crate) miss_hold: fn() -> Duration,
    pub(crate) limit: fn(&Value) -> Duration,
}

impl Pace {
    #[cfg_attr(not(target_os = "macos"), allow(dead_code))]
    pub(crate) fn real() -> Self {
        Self {
            quiet: QUIET_AFTER_NO_ANSWER,
            refusal_shown: REFUSAL_SHOWN_FOR,
            miss_hold,
            limit: timeout_of,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Gate {
    Open,
    TooSoon,
    Repeated,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Entry {
    pub(crate) gate: Gate,
    pub(crate) missed: Option<Notice>,
    site: String,
    host: String,
    era: u64,
}

struct SitePace {
    unanswered: u32,
    last_end: Instant,
    missed: Option<Notice>,
    is_refusal_told: bool,
}

#[derive(Default)]
struct TabPace {
    era: u64,
    is_frame_noticed: bool,
    sites: HashMap<String, SitePace>,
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
    is_held_miss: bool,
    told_tabs: HashSet<String>,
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
    paces: Mutex<HashMap<String, TabPace>>,
    owed: Mutex<HashMap<ProfileId, Instant>>,
}

impl PasskeyDesk {
    pub(crate) fn of(parts: DeskParts) -> Self {
        Self {
            parts,
            active: Mutex::new(None),
            paces: Mutex::new(HashMap::new()),
            owed: Mutex::new(HashMap::new()),
        }
    }

    pub(crate) fn miss_hold(&self) -> Duration {
        (self.parts.pace.miss_hold)()
    }

    pub(crate) fn limit_of(&self, options: &Value) -> Duration {
        (self.parts.pace.limit)(options)
    }

    pub(crate) fn enter(&self, tab_id: &str, frame: &PageFrame, now: Instant) -> Entry {
        let site = registrable_of(&frame.host, &self.parts.is_public_suffix);
        let quiet = self.parts.pace.quiet;
        let mut paces = lock_or_recover(&self.paces);
        let tab = paces.entry(tab_id.to_string()).or_default();
        tab.sites
            .retain(|_, pace| now.saturating_duration_since(pace.last_end) < FORGOTTEN_AFTER);
        let gate = match tab.sites.get(&site) {
            None => Gate::Open,
            Some(pace) if now.saturating_duration_since(pace.last_end) < quiet => Gate::TooSoon,
            Some(pace) if pace.unanswered >= UNANSWERED_BEFORE_ASKING => Gate::Repeated,
            Some(_) => Gate::Open,
        };
        Entry {
            gate,
            missed: tab.sites.get(&site).and_then(|pace| pace.missed),
            site,
            host: frame.host.clone(),
            era: tab.era,
        }
    }

    pub(crate) fn unanswered(&self, tab_id: &str, entry: &Entry, now: Instant) {
        let mut paces = lock_or_recover(&self.paces);
        let Some(tab) = paces.get_mut(tab_id).filter(|tab| tab.era == entry.era) else {
            return;
        };
        let pace = tab.sites.entry(entry.site.clone()).or_insert(SitePace {
            unanswered: 0,
            last_end: now,
            missed: None,
            is_refusal_told: false,
        });
        pace.unanswered += 1;
        pace.last_end = now;
        pace.missed = None;
        pace.is_refusal_told = false;
    }

    pub(crate) fn remember_miss(&self, tab_id: &str, entry: &Entry, notice: Notice) {
        let mut paces = lock_or_recover(&self.paces);
        let pace = paces
            .get_mut(tab_id)
            .filter(|tab| tab.era == entry.era)
            .and_then(|tab| tab.sites.get_mut(&entry.site));
        if let Some(pace) = pace {
            pace.missed = Some(notice);
        }
    }

    pub(crate) fn refusal_shown(&self) -> Duration {
        self.parts.pace.refusal_shown
    }

    pub(crate) fn is_first_refusal(&self, tab_id: &str, entry: &Entry) -> bool {
        let mut paces = lock_or_recover(&self.paces);
        let pace = paces
            .get_mut(tab_id)
            .filter(|tab| tab.era == entry.era)
            .and_then(|tab| tab.sites.get_mut(&entry.site));
        pace.is_some_and(|pace| !std::mem::replace(&mut pace.is_refusal_told, true))
    }

    pub(crate) fn holds_one_for(&self, entry: &Entry) -> bool {
        let Ok(known) = self.parts.store.list() else {
            return true;
        };
        known
            .iter()
            .any(|passkey| is_host_or_parent(&passkey.rp_id, &entry.host))
    }

    pub(crate) fn owe_offer(&self, profile: ProfileId, now: Instant) {
        lock_or_recover(&self.owed).insert(profile, now);
    }

    pub(crate) fn owes_offer(&self, profile: &ProfileId, now: Instant) -> bool {
        lock_or_recover(&self.owed)
            .get(profile)
            .is_some_and(|since| now.saturating_duration_since(*since) < OFFER_OWED_FOR)
    }

    pub(crate) fn forget_offers(&self) {
        lock_or_recover(&self.owed).clear();
    }

    pub(crate) fn succeeded(&self, tab_id: &str, entry: &Entry) {
        if let Some(tab) = lock_or_recover(&self.paces).get_mut(tab_id) {
            tab.sites.remove(&entry.site);
        }
    }

    pub(crate) fn person_navigated(&self, tab_id: &str) {
        if let Some(tab) = lock_or_recover(&self.paces).get_mut(tab_id) {
            tab.era += 1;
            tab.sites.clear();
        }
    }

    pub(crate) fn is_first_frame_ask(&self, tab_id: &str) -> bool {
        let mut paces = lock_or_recover(&self.paces);
        let tab = paces.entry(tab_id.to_string()).or_default();
        let is_first = !tab.is_frame_noticed;
        tab.is_frame_noticed = true;
        is_first
    }

    pub(crate) fn new_document(&self, tab_id: &str) {
        if let Some(tab) = lock_or_recover(&self.paces).get_mut(tab_id) {
            tab.is_frame_noticed = false;
        }
        self.end_tab(tab_id);
    }

    pub(crate) fn closed(&self, tab_id: &str) {
        lock_or_recover(&self.paces).remove(tab_id);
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
        let yielding = active
            .as_ref()
            .filter(|current| current.is_held_miss && current.tab_id != tab_id)
            .map(|current| Arc::clone(&current.end));
        if active.is_some() && yielding.is_none() {
            return None;
        }
        let end = Arc::new(AskEnd::default());
        *active = Some(Active {
            tab_id: tab_id.to_string(),
            ask,
            end: Arc::clone(&end),
            is_held_miss: false,
            told_tabs: HashSet::new(),
        });
        drop(active);
        if let Some(yielding) = yielding {
            yielding.end();
        }
        Some(end)
    }

    pub(crate) fn hold_miss(&self, end: &AskEnd) {
        let mut active = lock_or_recover(&self.active);
        if let Some(current) = active
            .as_mut()
            .filter(|current| std::ptr::eq(Arc::as_ptr(&current.end), end))
        {
            current.is_held_miss = true;
        }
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

    fn end_that(&self, matches: impl Fn(&Active) -> bool) -> Option<Arc<AskEnd>> {
        lock_or_recover(&self.active)
            .as_ref()
            .filter(|current| matches(current))
            .map(|current| Arc::clone(&current.end))
    }

    pub(crate) fn end_tab(&self, tab_id: &str) -> bool {
        let Some(end) = self.end_of(tab_id) else {
            return false;
        };
        end.end();
        true
    }

    pub(crate) fn skip(&self, tab_id: &str) {
        if let Some(end) = self.end_of(tab_id) {
            end.skip();
        }
    }

    pub(crate) fn abort(&self, tab_id: &str, ask: u64) -> bool {
        let asked = self.end_that(|current| current.tab_id == tab_id && current.ask == ask);
        let Some(end) = asked else {
            return false;
        };
        end.end();
        true
    }

    pub(crate) fn first_busy_elsewhere(&self, tab_id: &str) -> Option<Arc<AskEnd>> {
        let mut active = lock_or_recover(&self.active);
        let current = active.as_mut().filter(|current| current.tab_id != tab_id)?;
        current
            .told_tabs
            .insert(tab_id.to_string())
            .then(|| Arc::clone(&current.end))
    }

    fn end_of(&self, tab_id: &str) -> Option<Arc<AskEnd>> {
        self.end_that(|current| current.tab_id == tab_id)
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

    fn enter(desk: &PasskeyDesk, tab_id: &str, now: Instant) -> Entry {
        desk.enter(tab_id, &page("login.harborline.test"), now)
    }

    fn gate(desk: &PasskeyDesk, tab_id: &str, now: Instant) -> Gate {
        enter(desk, tab_id, now).gate
    }

    #[test]
    fn an_ask_left_unanswered_keeps_its_site_quiet_for_two_seconds() {
        let desk = desk();
        let start = Instant::now();
        let entry = enter(&desk, "a", start);
        assert_eq!(entry.gate, Gate::Open);
        desk.unanswered("a", &entry, start);
        assert_eq!(
            gate(&desk, "a", start + Duration::from_millis(1_999)),
            Gate::TooSoon
        );
        assert_eq!(gate(&desk, "a", start + Duration::from_secs(2)), Gate::Open);
        assert_eq!(gate(&desk, "b", start), Gate::Open);
    }

    #[test]
    fn two_asks_left_unanswered_make_the_next_one_wait_for_the_person() {
        let desk = desk();
        let start = Instant::now();
        let later = start + Duration::from_secs(10);
        let entry = enter(&desk, "a", start);
        desk.unanswered("a", &entry, start);
        assert_eq!(gate(&desk, "a", later), Gate::Open);
        desk.unanswered("a", &entry, start);
        assert_eq!(gate(&desk, "a", later), Gate::Repeated);
        assert_eq!(gate(&desk, "a", start), Gate::TooSoon);
        desk.unanswered("a", &entry, later);
        assert_eq!(gate(&desk, "a", later), Gate::TooSoon);
        assert_eq!(
            gate(&desk, "a", later + Duration::from_secs(2)),
            Gate::Repeated
        );
    }

    #[test]
    fn the_count_belongs_to_the_tab_and_the_registrable_site() {
        let desk = desk();
        let start = Instant::now();
        let later = start + Duration::from_secs(10);
        let entry = enter(&desk, "a", start);
        desk.unanswered("a", &entry, start);
        desk.unanswered("a", &entry, start);
        let at = |host: &str| desk.enter("a", &page(host), later).gate;
        assert_eq!(at("app.harborline.test"), Gate::Repeated);
        assert_eq!(at("harborline.test"), Gate::Repeated);
        assert_eq!(at("northwind.test"), Gate::Open);
        assert_eq!(at("harborline.co.test"), Gate::Open);
        assert_eq!(gate(&desk, "b", later), Gate::Open);
    }

    #[test]
    fn only_a_passkey_the_page_can_use_counts_as_held() {
        let desk = desk();
        let holds = |host: &str| {
            let entry = desk.enter("a", &page(host), Instant::now());
            desk.holds_one_for(&entry)
        };
        desk.parts
            .store
            .add(passkey("one", "login.harborline.test", "dana"))
            .unwrap();
        assert!(holds("login.harborline.test"));
        assert!(holds("eu.login.harborline.test"));
        assert!(!holds("blog.harborline.test"));
        assert!(!holds("harborline.test"));
        assert!(!holds("evillogin.harborline.test"));
        desk.parts
            .store
            .add(passkey("two", "harborline.test", "dana"))
            .unwrap();
        assert!(holds("blog.harborline.test"));
    }

    #[test]
    fn an_offer_is_owed_for_ten_minutes_and_to_one_profile() {
        let desk = desk();
        let start = Instant::now();
        let after = |seconds: u64| start + Duration::from_secs(seconds);
        let profile = ProfileId::of_workspace("harborline").expect("a profile");
        let other = ProfileId::of_workspace("northwind").expect("a profile");
        assert!(!desk.owes_offer(&profile, start));
        desk.owe_offer(profile, start);
        assert!(desk.owes_offer(&profile, after(599)));
        assert!(!desk.owes_offer(&other, after(1)));
        assert!(!desk.owes_offer(&profile, after(600)));
    }

    #[test]
    fn a_new_document_keeps_the_count_and_a_success_starts_it_again() {
        let desk = desk();
        let start = Instant::now();
        let later = start + Duration::from_secs(10);
        let entry = enter(&desk, "a", start);
        desk.unanswered("a", &entry, start);
        desk.unanswered("a", &entry, start);
        desk.new_document("a");
        assert_eq!(gate(&desk, "a", later), Gate::Repeated);
        assert_eq!(gate(&desk, "a", start), Gate::TooSoon);
        desk.succeeded("a", &entry);
        assert_eq!(gate(&desk, "a", start), Gate::Open);
    }

    #[test]
    fn a_navigation_by_the_person_starts_the_count_again_and_drops_a_late_end() {
        let desk = desk();
        let start = Instant::now();
        let old = enter(&desk, "a", start);
        desk.unanswered("a", &old, start);
        desk.unanswered("a", &old, start);
        desk.person_navigated("a");
        assert_eq!(gate(&desk, "a", start), Gate::Open);
        desk.unanswered("a", &old, start);
        assert_eq!(gate(&desk, "a", start), Gate::Open);
        let new = enter(&desk, "a", start);
        desk.unanswered("a", &new, start);
        assert_eq!(gate(&desk, "a", start), Gate::TooSoon);
    }

    #[test]
    fn five_quiet_minutes_start_the_count_again() {
        let desk = desk();
        let start = Instant::now();
        let entry = enter(&desk, "a", start);
        desk.unanswered("a", &entry, start);
        desk.unanswered("a", &entry, start);
        assert_eq!(
            gate(&desk, "a", start + Duration::from_secs(299)),
            Gate::Repeated
        );
        desk.unanswered("a", &entry, start + Duration::from_secs(299));
        assert_eq!(
            gate(&desk, "a", start + Duration::from_secs(598)),
            Gate::Repeated
        );
        assert_eq!(
            gate(&desk, "a", start + Duration::from_secs(599)),
            Gate::Open
        );
    }

    #[test]
    fn a_closed_tab_is_forgotten_and_a_late_end_counts_for_nobody() {
        let desk = desk();
        let start = Instant::now();
        let entry = enter(&desk, "a", start);
        let end = desk.begin("a", 1).expect("the desk is free");
        desk.closed("a");
        assert!(end.is_ended());
        desk.unanswered("a", &entry, start);
        assert_eq!(gate(&desk, "a", start), Gate::Open);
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
    fn a_held_miss_gives_its_place_to_another_tab_and_to_no_one_else() {
        let desk = desk();
        let miss = desk.begin("a", 1).expect("the desk is free");
        assert!(desk.begin("b", 1).is_none());
        desk.hold_miss(&miss);
        assert!(desk.begin("a", 2).is_none());
        assert!(!miss.is_ended());
        let next = desk.begin("b", 1).expect("the miss gives its place");
        assert!(miss.is_ended());
        assert!(!next.is_ended());
        desk.finish(&miss);
        assert!(desk.begin("c", 1).is_none());
        desk.hold_miss(&miss);
        assert!(desk.begin("c", 1).is_none());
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
