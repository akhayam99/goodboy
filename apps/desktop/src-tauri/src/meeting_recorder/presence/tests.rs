use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

use serde_json::json;

use super::families::{family_of, family_of_process, Kind, Measured, FAMILIES};
use super::machine::{
    Flag, Machine, Sample, EXPECTED_OFFER_AFTER_MS, FORGET_GONE_AFTER_MS, GONE_AFTER_MS,
    MAX_EXPECTED_APPS, OFFER_AFTER_MS, WAKE_GAP_MS,
};
use super::{Phase, PresenceService, PresenceSink, PresenceSnapshot, Reader};

const SLACK: &str = "com.tinyspeck.slackmacgap";
const ZOOM: &str = "us.zoom.xos";
const CHROME: &str = "com.google.Chrome";
const CHROME_HELPER: &str = "com.google.Chrome.helper";
const MUSIC_APP: &str = "com.acme.player";
const SHARED_HELPER: &str = "company.thebrowser.browser.helper";
const WEBKIT_GPU: &str = "com.apple.WebKit.GPU";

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
        owner_bundle_id: None,
        input,
        output,
    }
}

fn owned(bundle_id: &str, owner: &str, input: Flag, output: Flag) -> Sample {
    Sample {
        owner_bundle_id: Some(owner.to_string()),
        ..sample(bundle_id, input, output)
    }
}

fn key_of_process(owner: Option<&str>, bundle_id: Option<&str>) -> Option<&'static str> {
    family_of_process(owner, bundle_id).map(|family| family.key)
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

fn kind_key_of(bundle_id: &str) -> Option<(&'static str, Kind)> {
    family_of(bundle_id).map(|family| (family.key, family.kind))
}

#[test]
fn it_maps_dia_and_its_helpers_to_the_dia_browser() {
    for id in [
        "company.thebrowser.dia",
        "company.thebrowser.dia.helper",
        "company.thebrowser.dia.helper.renderer",
    ] {
        assert_eq!(kind_key_of(id), Some(("dia", Kind::Browser)), "{id}");
    }
    assert_eq!(
        kind_key_of("company.thebrowser.Browser.helper"),
        Some(("arc", Kind::Browser))
    );
}

#[test]
fn it_maps_chrome_helpers_channels_and_meet_apps_to_chrome() {
    for id in [
        "com.google.Chrome.helper.renderer",
        "com.google.Chrome.beta",
        "com.google.Chrome.canary",
        "com.google.Chrome.app.kjgfgldnnfoeklkmfkjfagphfepbbdan",
    ] {
        assert_eq!(kind_key_of(id), Some(("chrome", Kind::Browser)), "{id}");
    }
    assert_eq!(
        kind_key_of("com.microsoft.edgemac.app.abc"),
        Some(("edge", Kind::Browser))
    );
    assert_eq!(
        kind_key_of("com.brave.Browser.beta.helper"),
        Some(("brave", Kind::Browser))
    );
}

#[test]
fn it_maps_the_other_browsers_to_their_own_family() {
    for (id, key) in [
        ("ai.perplexity.comet", "comet"),
        ("ai.perplexity.comet.helper", "comet"),
        ("org.chromium.Chromium", "chromium"),
        ("com.vivaldi.Vivaldi.helper", "vivaldi"),
        ("com.operasoftware.Opera", "opera"),
        ("com.operasoftware.OperaGX.helper", "opera"),
        ("com.kagi.kagimacOS", "orion"),
        ("app.zen-browser.zen", "zen"),
        ("org.mozilla.firefoxdeveloperedition", "firefox"),
        ("org.mozilla.nightly", "firefox"),
        ("com.apple.SafariTechnologyPreview", "safari"),
        ("com.apple.Safari.WebApp.abc", "safari"),
    ] {
        assert_eq!(kind_key_of(id), Some((key, Kind::Browser)), "{id}");
    }
}

#[test]
fn it_maps_the_zoom_teams_and_webex_helpers_to_their_call_app() {
    for (id, key) in [
        ("us.zoom.xos.helper", "zoom"),
        ("com.microsoft.teams2.helper", "teams"),
        ("com.microsoft.teams2.modulehost", "teams"),
        ("Cisco-Systems.Spark", "webex"),
        ("com.webex.meetingmanager", "webex"),
    ] {
        assert_eq!(kind_key_of(id), Some((key, Kind::App)), "{id}");
    }
}

#[test]
fn it_lists_every_bundle_root_once() {
    let mut roots: Vec<&str> = FAMILIES
        .iter()
        .flat_map(|family| family.bundle_ids.iter().copied())
        .collect();
    let total = roots.len();
    roots.sort_unstable();
    roots.dedup();
    assert_eq!(roots.len(), total);
}

#[test]
fn it_offers_a_call_for_dia_after_8_seconds_of_input_and_output() {
    let rig = watching_rig();
    run(&rig, in_call("company.thebrowser.dia.helper"), 0, 9_000);
    assert_eq!(phase_of(&rig, "dia"), Some(Phase::Present));
    assert_eq!(phase_of(&rig, "arc"), None);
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
fn it_never_offers_a_browser_on_input_alone_or_output_alone() {
    let rig = watching_rig();
    run(&rig, vec![sample(CHROME, Flag::Yes, Flag::No)], 0, 60_000);
    assert_eq!(phase_of(&rig, "chrome"), None);
    run(
        &rig,
        vec![sample(CHROME, Flag::No, Flag::Yes)],
        61_000,
        120_000,
    );
    assert_eq!(phase_of(&rig, "chrome"), None);
}

#[test]
fn it_offers_a_call_app_whose_input_alone_is_held_for_8_seconds() {
    let rig = watching_rig();
    let alone = vec![sample(ZOOM, Flag::Yes, Flag::No)];
    run(&rig, alone.clone(), 0, OFFER_AFTER_MS - 1_000);
    assert_eq!(phase_of(&rig, "zoom"), None);
    run(&rig, alone, OFFER_AFTER_MS, OFFER_AFTER_MS);
    assert_eq!(phase_of(&rig, "zoom"), Some(Phase::Present));
}

#[test]
fn it_never_offers_a_call_app_on_output_alone() {
    let rig = watching_rig();
    run(&rig, vec![sample(ZOOM, Flag::No, Flag::Yes)], 0, 60_000);
    assert_eq!(phase_of(&rig, "zoom"), None);
}

#[test]
fn it_matches_bundle_ids_without_case() {
    assert_eq!(
        family_of("COMPANY.THEBROWSER.DIA").map(|family| family.key),
        Some("dia")
    );
    assert_eq!(
        family_of("com.google.chrome.Helper").map(|family| family.key),
        Some("chrome")
    );
    assert_eq!(family_of("com.google.chromeremote"), None);
}

#[test]
fn it_names_a_shared_helper_after_the_browser_that_owns_it() {
    assert_eq!(
        key_of_process(Some("company.thebrowser.dia"), Some(SHARED_HELPER)),
        Some("dia")
    );
    assert_eq!(
        key_of_process(Some("company.thebrowser.Browser"), Some(SHARED_HELPER)),
        Some("arc")
    );
}

#[test]
fn it_names_a_webkit_process_after_the_app_that_owns_it() {
    assert_eq!(
        key_of_process(Some("com.apple.Safari"), Some(WEBKIT_GPU)),
        Some("safari")
    );
    assert_eq!(
        key_of_process(Some("com.kagi.kagimacOS"), Some(WEBKIT_GPU)),
        Some("orion")
    );
    assert_eq!(
        key_of_process(Some("com.harborline.desk"), Some(WEBKIT_GPU)),
        None
    );
    assert_eq!(key_of_process(None, Some(WEBKIT_GPU)), None);
}

#[test]
fn it_falls_back_to_the_own_id_of_a_process_with_no_known_owner() {
    assert_eq!(key_of_process(None, Some(CHROME_HELPER)), Some("chrome"));
    assert_eq!(
        key_of_process(Some("com.apple.launchd"), Some(ZOOM)),
        Some("zoom")
    );
    assert_eq!(key_of_process(None, None), None);
}

#[test]
fn it_offers_a_call_in_dia_and_in_safari_through_their_helpers() {
    let rig = watching_rig();
    let samples = vec![
        owned(
            SHARED_HELPER,
            "company.thebrowser.dia",
            Flag::Yes,
            Flag::Yes,
        ),
        owned(WEBKIT_GPU, "com.apple.Safari", Flag::Yes, Flag::Yes),
    ];
    run(&rig, samples, 0, OFFER_AFTER_MS);
    assert_eq!(phase_of(&rig, "dia"), Some(Phase::Present));
    assert_eq!(phase_of(&rig, "safari"), Some(Phase::Present));
    assert_eq!(phase_of(&rig, "arc"), None);
}

#[test]
fn it_never_counts_a_webkit_process_of_an_app_that_is_no_browser() {
    let rig = watching_rig();
    let samples = vec![owned(
        WEBKIT_GPU,
        "com.harborline.desk",
        Flag::Yes,
        Flag::Yes,
    )];
    run(&rig, samples, 0, 60_000);
    assert!(rig.service.snapshot().families.is_empty());
}

#[test]
fn it_offers_an_expected_browser_after_2_seconds_of_input_alone() {
    let rig = watching_rig();
    rig.service.expect(Some(Vec::new()));
    let alone = vec![sample(CHROME, Flag::Yes, Flag::No)];
    run(&rig, alone.clone(), 0, EXPECTED_OFFER_AFTER_MS - 1_000);
    assert_eq!(phase_of(&rig, "chrome"), None);
    run(
        &rig,
        alone,
        EXPECTED_OFFER_AFTER_MS,
        EXPECTED_OFFER_AFTER_MS,
    );
    assert_eq!(phase_of(&rig, "chrome"), Some(Phase::Present));
}

#[test]
fn it_offers_only_the_expected_call_app_early() {
    let rig = watching_rig();
    rig.service.expect(Some(vec!["zoom".to_string()]));
    let samples = vec![
        sample(ZOOM, Flag::Yes, Flag::No),
        sample(SLACK, Flag::Yes, Flag::Yes),
    ];
    run(&rig, samples, 0, EXPECTED_OFFER_AFTER_MS);
    assert_eq!(phase_of(&rig, "zoom"), Some(Phase::Present));
    assert_eq!(phase_of(&rig, "slack"), None);
}

#[test]
fn it_keeps_the_8_seconds_for_a_call_with_no_event() {
    let rig = watching_rig();
    rig.service.expect(Some(Vec::new()));
    rig.service.expect(None);
    run(&rig, in_call(CHROME), 0, OFFER_AFTER_MS - 1_000);
    assert_eq!(phase_of(&rig, "chrome"), None);
    run(&rig, in_call(CHROME), OFFER_AFTER_MS, OFFER_AFTER_MS);
    assert_eq!(phase_of(&rig, "chrome"), Some(Phase::Present));
}

#[test]
fn it_stops_expecting_when_the_chip_goes_off() {
    let rig = watching_rig();
    rig.service.expect(Some(Vec::new()));
    rig.service.watch(false);
    rig.service.watch(true);
    run(
        &rig,
        vec![sample(CHROME, Flag::Yes, Flag::No)],
        0,
        OFFER_AFTER_MS + 2_000,
    );
    assert_eq!(phase_of(&rig, "chrome"), None);
}

#[test]
fn it_keeps_a_short_list_of_expected_apps() {
    let rig = watching_rig();
    let mut apps = vec!["acme".to_string(); MAX_EXPECTED_APPS];
    apps.push("zoom".to_string());
    rig.service.expect(Some(apps));
    run(
        &rig,
        vec![sample(ZOOM, Flag::Yes, Flag::No)],
        0,
        EXPECTED_OFFER_AFTER_MS,
    );
    assert_eq!(phase_of(&rig, "zoom"), None);
}

#[test]
fn it_restarts_the_8_seconds_when_the_hold_breaks() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, 5_000);
    run(&rig, vec![sample(SLACK, Flag::No, Flag::Yes)], 6_000, 6_000);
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
    run(&rig, in_call(ZOOM), 40_000, 40_000 + OFFER_AFTER_MS);
    let rejoined = rig.service.snapshot().families[0].clone();
    assert_eq!(rejoined.phase, Phase::Present);
    assert_eq!(rejoined.episode, first.episode);
    assert_eq!(rejoined.started_at_ms, first.started_at_ms);
    assert_eq!(rejoined.gone_at_ms, None);
}

#[test]
fn it_changes_nothing_when_one_active_read_follows_a_gone_call() {
    let rig = watching_rig();
    run(&rig, in_call(ZOOM), 0, 10_000);
    run(&rig, idle(ZOOM), 11_000, 11_000 + GONE_AFTER_MS);
    let before = rig.service.snapshot();
    assert_eq!(before.families[0].phase, Phase::Gone);
    run(&rig, in_call(ZOOM), 40_000, 40_000);
    assert_eq!(rig.service.snapshot(), before);
    run(&rig, idle(ZOOM), 41_000, 41_000);
    run(&rig, in_call(ZOOM), 42_000, 42_000 + OFFER_AFTER_MS - 1_000);
    assert_eq!(rig.service.snapshot(), before);
    run(
        &rig,
        in_call(ZOOM),
        42_000 + OFFER_AFTER_MS,
        42_000 + OFFER_AFTER_MS,
    );
    assert_eq!(phase_of(&rig, "zoom"), Some(Phase::Present));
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
fn it_drops_an_idle_timer_after_a_long_unreadable_span() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, 10_000);
    run(&rig, idle(SLACK), 11_000, 12_000);
    rig.reader.set(None);
    for at in (13_000..=60_000).step_by(1_000) {
        rig.service.tick(at);
    }
    run(&rig, idle(SLACK), 61_000, 61_000);
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
    run(&rig, idle(SLACK), 62_000, 61_000 + GONE_AFTER_MS - 1_000);
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
    run(
        &rig,
        idle(SLACK),
        61_000 + GONE_AFTER_MS,
        61_000 + GONE_AFTER_MS,
    );
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Gone));
}

#[test]
fn it_drops_a_hold_timer_after_a_long_unreadable_span() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, 4_000);
    rig.reader.set(None);
    for at in (5_000..=65_000).step_by(1_000) {
        rig.service.tick(at);
    }
    run(&rig, in_call(SLACK), 66_000, 66_000);
    assert_eq!(phase_of(&rig, "slack"), None);
    run(&rig, in_call(SLACK), 67_000, 66_000 + OFFER_AFTER_MS);
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
}

#[test]
fn it_drops_an_idle_timer_after_a_long_unknown_span() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, 10_000);
    run(&rig, idle(SLACK), 11_000, 20_000);
    let unknown = vec![sample(SLACK, Flag::Unknown, Flag::No)];
    run(&rig, unknown, 21_000, 60_000);
    run(&rig, idle(SLACK), 61_000, 61_000);
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
    run(&rig, idle(SLACK), 62_000, 61_000 + GONE_AFTER_MS - 1_000);
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
    run(
        &rig,
        idle(SLACK),
        61_000 + GONE_AFTER_MS,
        61_000 + GONE_AFTER_MS,
    );
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Gone));
}

#[test]
fn it_drops_a_hold_timer_after_a_long_unknown_span() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, 4_000);
    let unknown = vec![sample(SLACK, Flag::Unknown, Flag::Yes)];
    run(&rig, unknown, 5_000, 20_000);
    run(&rig, in_call(SLACK), 21_000, 21_000);
    assert_eq!(phase_of(&rig, "slack"), None);
    run(&rig, in_call(SLACK), 22_000, 21_000 + OFFER_AFTER_MS);
    assert_eq!(phase_of(&rig, "slack"), Some(Phase::Present));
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

#[test]
fn it_turns_the_service_off_when_the_main_window_is_destroyed() {
    let rig = watching_rig();
    run(&rig, in_call(SLACK), 0, OFFER_AFTER_MS);
    rig.service.window_destroyed("main");
    let snapshot = rig.service.snapshot();
    assert!(!snapshot.is_watching);
    assert!(snapshot.families.is_empty());
    assert_eq!(rig.events.all().last().cloned(), Some(snapshot));
}

#[test]
fn it_keeps_the_service_on_when_another_window_is_destroyed() {
    let rig = watching_rig();
    rig.service.window_destroyed("win-harborline");
    rig.service.window_destroyed("call-chip");
    assert!(rig.service.snapshot().is_watching);
}

#[test]
fn it_lets_only_the_main_window_flip_the_watch() {
    let ledger: serde_json::Value =
        serde_json::from_str(include_str!("../../../window-commands.json")).expect("json");
    let names = |list: &str| -> Vec<String> {
        ledger[list]
            .as_array()
            .expect("a ledger list")
            .iter()
            .map(|name| name.as_str().expect("a name").to_string())
            .collect()
    };
    assert!(names("main-only").contains(&"call_presence_watch".to_string()));
    assert!(names("main-only").contains(&"call_presence_expect".to_string()));
    assert!(!names("every-window").contains(&"call_presence_expect".to_string()));
    assert!(!names("every-window").contains(&"call_presence_watch".to_string()));
    assert!(names("every-window").contains(&"call_presence_snapshot".to_string()));
}

struct PanickingReader;

impl Reader for PanickingReader {
    fn read(&self) -> Option<Vec<Sample>> {
        panic!("core audio failed");
    }
}

#[test]
fn it_survives_a_reader_that_panics() {
    let events = Arc::new(Collected::default());
    let service = PresenceService::new(Arc::new(PanickingReader), events);
    service.watch(true);
    assert!(!service.guarded_tick(1_000));
    assert!(service.snapshot().is_watching);
    assert!(!service.guarded_tick(2_000));
}

#[test]
fn it_parks_the_poller_until_the_watch_is_on() {
    let rig = rig();
    let service = rig.service.clone();
    let (sender, receiver) = std::sync::mpsc::channel();
    std::thread::spawn(move || {
        service.wait_until_watching();
        sender.send(()).expect("send");
    });
    assert!(receiver
        .recv_timeout(std::time::Duration::from_millis(200))
        .is_err());
    rig.service.watch(true);
    assert!(receiver
        .recv_timeout(std::time::Duration::from_secs(5))
        .is_ok());
}

#[test]
fn it_publishes_revisions_in_rising_order_across_threads() {
    let rig = rig();
    let workers: Vec<_> = (0..4)
        .map(|_| {
            let service = rig.service.clone();
            std::thread::spawn(move || {
                for index in 0..200 {
                    service.watch(index % 2 == 0);
                }
            })
        })
        .collect();
    for worker in workers {
        worker.join().expect("worker");
    }
    let revisions: Vec<u64> = rig
        .events
        .all()
        .iter()
        .map(|event| event.revision)
        .collect();
    assert!(revisions.len() > 1);
    assert!(revisions.windows(2).all(|pair| pair[0] < pair[1]));
}

#[cfg(target_os = "macos")]
mod samples {
    use crate::meeting_recorder::presence::machine::{Flag, Sample};
    use crate::meeting_recorder::presence::reader::samples_of;
    use crate::platform::audio_process::{AudioProcess, Reading, Running};

    fn process(bundle_id: Option<&str>, input: Running, output: Running) -> AudioProcess {
        AudioProcess {
            pid: 4242,
            bundle_id: bundle_id.map(str::to_string),
            owner_bundle_id: bundle_id.map(|_| "com.acme.owner".to_string()),
            is_ours: false,
            input,
            output,
        }
    }

    #[test]
    fn it_maps_an_unreadable_list_to_none() {
        assert_eq!(samples_of(Reading::Unknown), None);
    }

    #[test]
    fn it_leaves_out_a_process_of_this_app() {
        let ours = AudioProcess {
            is_ours: true,
            ..process(Some("com.google.Chrome"), Running::Yes, Running::Yes)
        };
        assert_eq!(samples_of(Reading::Known(vec![ours])), Some(Vec::new()));
    }

    #[test]
    fn it_maps_an_empty_known_list_to_an_empty_list() {
        assert_eq!(samples_of(Reading::Known(Vec::new())), Some(Vec::new()));
    }

    #[test]
    fn it_maps_every_flag_value_on_both_channels() {
        let reading = Reading::Known(vec![
            process(Some("us.zoom.xos"), Running::Yes, Running::No),
            process(Some("com.google.Chrome"), Running::No, Running::Unknown),
            process(None, Running::Unknown, Running::Yes),
        ]);
        assert_eq!(
            samples_of(reading),
            Some(vec![
                Sample {
                    bundle_id: Some("us.zoom.xos".to_string()),
                    owner_bundle_id: Some("com.acme.owner".to_string()),
                    input: Flag::Yes,
                    output: Flag::No,
                },
                Sample {
                    bundle_id: Some("com.google.Chrome".to_string()),
                    owner_bundle_id: Some("com.acme.owner".to_string()),
                    input: Flag::No,
                    output: Flag::Unknown,
                },
                Sample {
                    bundle_id: None,
                    owner_bundle_id: None,
                    input: Flag::Unknown,
                    output: Flag::Yes,
                },
            ])
        );
    }
}
