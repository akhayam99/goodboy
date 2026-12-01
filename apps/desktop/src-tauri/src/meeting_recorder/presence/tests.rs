use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

use serde_json::json;

use super::families::{family_of, Measured};
use super::machine::{
    Flag, Machine, Sample, FORGET_GONE_AFTER_MS, GONE_AFTER_MS, OFFER_AFTER_MS, WAKE_GAP_MS,
};
use super::{Phase, PresenceService, PresenceSink, PresenceSnapshot, Reader};

const SLACK: &str = "com.tinyspeck.slackmacgap";
const ZOOM: &str = "us.zoom.xos";
const CHROME: &str = "com.google.Chrome";
const CHROME_HELPER: &str = "com.google.Chrome.helper";
const MUSIC_APP: &str = "com.acme.player";

static MEASURED_ZOOM: &[Measured] = &[Measured {
    key: "zoom",
    can_follow_mute: true,
    is_pause_only: false,
}];

static MEASURED_PAUSE_ONLY: &[Measured] = &[Measured {
    key: "slack",
    can_follow_mute: false,
    is_pause_only: true,
}];

fn sample(bundle_id: &str, input: Flag, output: Flag) -> Sample {
    Sample {
        bundle_id: Some(bundle_id.to_string()),
        input,
        output,
    }
}

fn in_call(bundle_id: &str) -> Vec<Sample> {
    vec![sample(bundle_id, Flag::Yes, Flag::Yes)]
}

fn idle(bundle_id: &str) -> Vec<Sample> {
    vec![sample(bundle_id, Flag::No, Flag::No)]
}

#[derive(Default)]
struct FakeReader {
    samples: Mutex<Option<Vec<Sample>>>,
    reads: AtomicUsize,
    on_read: Mutex<Option<Box<dyn Fn() + Send>>>,
}

impl FakeReader {
    fn set(&self, samples: Option<Vec<Sample>>) {
        *self.samples.lock().expect("lock") = samples;
    }

    fn reads(&self) -> usize {
        self.reads.load(Ordering::SeqCst)
    }
}

impl Reader for FakeReader {
    fn read(&self) -> Option<Vec<Sample>> {
        self.reads.fetch_add(1, Ordering::SeqCst);
        if let Some(hook) = self.on_read.lock().expect("lock").as_ref() {
            hook();
        }
        self.samples.lock().expect("lock").clone()
    }
}

#[derive(Default)]
struct Collected(Mutex<Vec<PresenceSnapshot>>);

impl Collected {
    fn all(&self) -> Vec<PresenceSnapshot> {
        self.0.lock().expect("lock").clone()
    }
}

impl PresenceSink for Collected {
    fn publish(&self, snapshot: &PresenceSnapshot) {
        self.0.lock().expect("lock").push(snapshot.clone());
    }
}

struct Rig {
    reader: Arc<FakeReader>,
    events: Arc<Collected>,
    service: PresenceService,
}

fn rig_with(machine: Machine) -> Rig {
    let reader = Arc::new(FakeReader::default());
    let events = Arc::new(Collected::default());
    let service = PresenceService::with_machine(reader.clone(), events.clone(), machine);
    Rig {
        reader,
        events,
        service,
    }
}

fn rig() -> Rig {
    rig_with(Machine::new())
}

fn watching_rig() -> Rig {
    let rig = rig();
    rig.service.watch(true);
    rig
}

fn run(rig: &Rig, samples: Vec<Sample>, from_ms: i64, to_ms: i64) {
    rig.reader.set(Some(samples));
    let mut at = from_ms;
    while at <= to_ms {
        rig.service.tick(at);
        at += 1_000;
    }
}

fn phase_of(rig: &Rig, family: &str) -> Option<Phase> {
    rig.service
        .snapshot()
        .families
        .iter()
        .find(|presence| presence.family == family)
        .map(|presence| presence.phase)
}

#[test]
fn it_matches_a_family_by_its_bundle_id_and_its_helpers() {
    assert_eq!(family_of(CHROME).map(|family| family.key), Some("chrome"));
    assert_eq!(
        family_of(CHROME_HELPER).map(|family| family.key),
        Some("chrome")
    );
    assert_eq!(family_of(ZOOM).map(|family| family.key), Some("zoom"));
    assert_eq!(
        family_of("com.microsoft.teams2").map(|family| family.key),
        Some("teams")
    );
    assert_eq!(
        family_of("com.microsoft.teams").map(|family| family.key),
        Some("teams")
    );
}

#[test]
fn it_never_matches_a_bare_webkit_prefix_or_a_music_app() {
    assert_eq!(family_of("com.apple.WebKit"), None);
    assert_eq!(family_of("com.apple.WebKit.GPU"), None);
    assert_eq!(family_of("com.google.ChromeRemote"), None);
    assert_eq!(family_of(MUSIC_APP), None);
}

#[test]
fn it_offers_a_call_after_input_and_output_are_held_for_8_seconds() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, OFFER_AFTER_MS - 1_000);
    assert_eq!(phase_of(&rig, "slack"), None);
    run(&rig, in_call(SLACK), OFFER_AFTER_MS, OFFER_AFTER_MS);
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
}

#[test]
fn it_never_offers_input_alone_or_output_alone() {
    let rig = watching_rig();
    run(&rig, vec![sample(SLACK, Flag::Yes, Flag::No)], 0, 60_000);
    assert_eq!(phase_of(&rig, "slack"), None);
    run(
        &rig,
        vec![sample(SLACK, Flag::No, Flag::Yes)],
        61_000,
        120_000,
    );
    assert_eq!(phase_of(&rig, "slack"), None);
}

#[test]
fn it_restarts_the_8_seconds_when_the_hold_breaks() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, 5_000);
    run(&rig, vec![sample(SLACK, Flag::Yes, Flag::No)], 6_000, 6_000);
    run(&rig, in_call(SLACK), 7_000, 13_000);
    assert_eq!(phase_of(&rig, "slack"), None);
    run(&rig, in_call(SLACK), 14_000, 15_000);
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
}

#[test]
fn it_ignores_an_app_that_is_not_a_call_app() {
    let rig = watching_rig();
    run(&rig, in_call(MUSIC_APP), 0, 60_000);
    assert!(rig.service.snapshot().families.is_empty());
    assert_eq!(rig.service.snapshot().revision, 1);
}

#[test]
fn it_counts_the_input_of_one_helper_and_the_output_of_another_as_one_call() {
    let rig = watching_rig();
    let samples = vec![
        sample(CHROME_HELPER, Flag::Yes, Flag::No),
        sample(CHROME, Flag::No, Flag::Yes),
    ];
    run(&rig, samples, 0, OFFER_AFTER_MS);
    assert_eq!(phase_of(&rig, "chrome"), Some(Phase::Present));
}

#[test]
fn it_sends_one_event_per_change_with_a_rising_revision() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, 30_000);
    let revisions: Vec<u64> = rig
        .events
        .all()
        .iter()
        .map(|event| event.revision)
        .collect();
    assert_eq!(revisions, vec![1, 2]);
    run(&rig, idle(SLACK), 31_000, 31_000 + GONE_AFTER_MS);
    let revisions: Vec<u64> = rig
        .events
        .all()
        .iter()
        .map(|event| event.revision)
        .collect();
    assert_eq!(revisions, vec![1, 2, 3]);
}

#[test]
fn it_goes_gone_after_input_and_output_are_both_idle_for_15_seconds() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, 10_000);
    run(&rig, idle(SLACK), 11_000, 11_000 + GONE_AFTER_MS - 1_000);
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
    run(
        &rig,
        idle(SLACK),
        11_000 + GONE_AFTER_MS,
        11_000 + GONE_AFTER_MS,
    );
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Gone));
    let family = &rig.service.snapshot().families[0];
    assert_eq!(family.gone_at_ms, Some(11_000 + GONE_AFTER_MS));
}

#[test]
fn it_does_not_go_gone_while_only_input_is_released() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, 10_000);
    run(
        &rig,
        vec![sample(SLACK, Flag::No, Flag::Yes)],
        11_000,
        120_000,
    );
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
    run(
        &rig,
        vec![sample(SLACK, Flag::Yes, Flag::No)],
        121_000,
        240_000,
    );
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
}

#[test]
fn it_resets_the_15_seconds_when_a_flag_comes_back() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, 10_000);
    run(&rig, idle(SLACK), 11_000, 20_000);
    run(
        &rig,
        vec![sample(SLACK, Flag::No, Flag::Yes)],
        21_000,
        21_000,
    );
    run(&rig, idle(SLACK), 22_000, 30_000);
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
}

#[test]
fn it_treats_an_app_missing_from_the_list_as_idle() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, 10_000);
    run(&rig, Vec::new(), 11_000, 11_000 + GONE_AFTER_MS);
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Gone));
}

#[test]
fn it_keeps_the_episode_when_the_same_app_rejoins() {
    let rig = watching_rig();
    run(&rig, in_call(ZOOM), 0, 10_000);
    let first = rig.service.snapshot().families[0].clone();
    run(&rig, idle(ZOOM), 11_000, 11_000 + GONE_AFTER_MS);
    assert_eq!(phase_of(&rig, "zoom"), Some(Phase::Gone));
    run(&rig, in_call(ZOOM), 40_000, 40_000);
    let rejoined = rig.service.snapshot().families[0].clone();
    assert_eq!(rejoined.phase, Phase::Present);
    assert_eq!(rejoined.episode, first.episode);
    assert_eq!(rejoined.started_at_ms, first.started_at_ms);
    assert_eq!(rejoined.gone_at_ms, None);
}

#[test]
fn it_starts_a_new_episode_once_a_gone_call_is_forgotten() {
    let rig = watching_rig();
    run(&rig, in_call(ZOOM), 0, 10_000);
    let first = rig.service.snapshot().families[0].episode;
    let gone_at = 11_000 + GONE_AFTER_MS;
    run(&rig, idle(ZOOM), 11_000, gone_at);
    run(
        &rig,
        idle(ZOOM),
        gone_at + 1_000,
        gone_at + FORGET_GONE_AFTER_MS,
    );
    assert!(rig.service.snapshot().families.is_empty());
    let start = gone_at + FORGET_GONE_AFTER_MS + 1_000;
    run(&rig, in_call(ZOOM), start, start + OFFER_AFTER_MS);
    let second = rig.service.snapshot().families[0].episode;
    assert!(second > first);
}

#[test]
fn it_tracks_two_apps_at_once() {
    let rig = watching_rig();
    let samples = vec![
        sample(SLACK, Flag::Yes, Flag::Yes),
        sample(ZOOM, Flag::Yes, Flag::Yes),
    ];
    run(&rig, samples, 0, OFFER_AFTER_MS);
    let keys: Vec<String> = rig
        .service
        .snapshot()
        .families
        .into_iter()
        .map(|family| family.family)
        .collect();
    assert_eq!(keys, vec!["slack".to_string(), "zoom".to_string()]);
}

#[test]
fn it_changes_nothing_when_the_list_cannot_be_read() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, 10_000);
    rig.reader.set(None);
    let before = rig.service.snapshot();
    for at in (11_000..=120_000).step_by(1_000) {
        rig.service.tick(at);
    }
    assert_eq!(rig.service.snapshot(), before);
}

#[test]
fn it_holds_its_timers_while_a_flag_is_unknown() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, 10_000);
    run(&rig, idle(SLACK), 11_000, 20_000);
    run(
        &rig,
        vec![sample(SLACK, Flag::Unknown, Flag::No)],
        21_000,
        21_000,
    );
    run(&rig, idle(SLACK), 22_000, 26_000);
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Gone));
}

#[test]
fn it_drops_its_timers_after_a_sleep_so_one_flicker_changes_nothing() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, 10_000);
    run(&rig, idle(SLACK), 11_000, 20_000);
    let woke_at = 20_000 + WAKE_GAP_MS + 60_000;
    run(&rig, idle(SLACK), woke_at, woke_at);
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
    run(&rig, in_call(SLACK), woke_at + 1_000, woke_at + 1_000);
    run(
        &rig,
        idle(SLACK),
        woke_at + 2_000,
        woke_at + 2_000 + GONE_AFTER_MS - 1_000,
    );
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
    run(
        &rig,
        idle(SLACK),
        woke_at + 2_000 + GONE_AFTER_MS,
        woke_at + 2_000 + GONE_AFTER_MS,
    );
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Gone));
}

#[test]
fn it_drops_its_timers_when_the_clock_jumps_back() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 100_000, 110_000);
    run(&rig, in_call(SLACK), 0, 0);
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
    run(&rig, idle(SLACK), 1_000, 1_000 + GONE_AFTER_MS - 1_000);
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
    run(
        &rig,
        idle(SLACK),
        1_000 + GONE_AFTER_MS,
        1_000 + GONE_AFTER_MS,
    );
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Gone));
}

#[test]
fn it_does_not_read_while_the_chip_is_off() {
    let rig = rig();
    rig.reader.set(Some(in_call(SLACK)));
    for at in (0..=30_000).step_by(1_000) {
        rig.service.tick(at);
    }
    assert_eq!(rig.reader.reads(), 0);
    assert!(rig.events.all().is_empty());
}

#[test]
fn it_stops_reading_and_forgets_every_call_when_the_chip_goes_off() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, 10_000);
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
    let reads = rig.reader.reads();
    let off = rig.service.watch(false);
    assert!(!off.is_watching);
    assert!(off.families.is_empty());
    for at in (11_000..=30_000).step_by(1_000) {
        rig.service.tick(at);
    }
    assert_eq!(rig.reader.reads(), reads);
    let last = rig.events.all().last().cloned().expect("an event");
    assert_eq!(last, off);
}

#[test]
fn it_sends_no_event_when_the_watch_does_not_change() {
    let rig = rig();
    rig.service.watch(false);
    assert!(rig.events.all().is_empty());
    rig.service.watch(true);
    rig.service.watch(true);
    assert_eq!(rig.events.all().len(), 1);
    assert_eq!(rig.service.snapshot().revision, 1);
}

#[test]
fn it_keeps_the_revision_rising_across_watch_cycles() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, 10_000);
    let before = rig.service.snapshot().revision;
    rig.service.watch(false);
    rig.service.watch(true);
    assert_eq!(rig.service.snapshot().revision, before + 2);
}

#[test]
fn it_drops_a_read_that_returns_after_the_chip_went_off() {
    let rig = watching_rig();
    let service = rig.service.clone();
    *rig.reader.on_read.lock().expect("lock") = Some(Box::new(move || {
        service.watch(false);
    }));
    run(&rig, in_call(SLACK), 0, 20_000);
    assert!(!rig.service.snapshot().is_watching);
    assert!(rig.service.snapshot().families.is_empty());
}

#[test]
fn it_promises_an_unmeasured_app_the_offer_only() {
    let rig = watching_rig();
    run(&rig, in_call(ZOOM), 0, OFFER_AFTER_MS);
    let family = &rig.service.snapshot().families[0];
    assert!(!family.is_measured);
    assert!(!family.can_end_by_presence);
    assert!(!family.can_follow_mute);
}

#[test]
fn it_lets_a_measured_app_end_and_follow_the_mute() {
    let rig = rig_with(Machine::with_measured(MEASURED_ZOOM));
    rig.service.watch(true);
    run(&rig, in_call(ZOOM), 0, OFFER_AFTER_MS);
    let family = &rig.service.snapshot().families[0];
    assert!(family.is_measured);
    assert!(family.can_end_by_presence);
    assert!(family.can_follow_mute);
}

#[test]
fn it_marks_a_pause_only_app_as_never_ending_by_presence() {
    let rig = rig_with(Machine::with_measured(MEASURED_PAUSE_ONLY));
    rig.service.watch(true);
    run(&rig, in_call(SLACK), 0, OFFER_AFTER_MS);
    run(
        &rig,
        idle(SLACK),
        OFFER_AFTER_MS + 1_000,
        OFFER_AFTER_MS + 1_000 + GONE_AFTER_MS,
    );
    let family = &rig.service.snapshot().families[0];
    assert_eq!(family.phase, Phase::Gone);
    assert!(family.is_measured);
    assert!(!family.can_end_by_presence);
}

#[test]
fn it_has_an_empty_measured_list_until_the_probe_table_fills_it() {
    assert!(super::families::MEASURED.is_empty());
}

#[test]
fn it_serializes_the_snapshot_for_the_webview() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, OFFER_AFTER_MS);
    let value = serde_json::to_value(rig.service.snapshot()).expect("json");
    assert_eq!(
        value,
        json!({
            "revision": 2,
            "isWatching": true,
            "families": [{
                "family": "slack",
                "label": "Slack",
                "kind": "app",
                "phase": "present",
                "episode": 1,
                "startedAtMs": 0,
                "goneAtMs": null,
                "isMeasured": false,
                "canEndByPresence": false,
                "canFollowMute": false
            }]
        })
    );
}

#[test]
fn it_names_the_event_the_webview_listens_to() {
    assert_eq!(super::PRESENCE_EVENT, "call-presence");
}
