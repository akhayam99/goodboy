use std::collections::HashMap;
use std::sync::atomic::Ordering;
use std::sync::{Arc, Mutex};

use rusqlite::Connection;
use serde_json::{json, Value};

use super::person::{wait_for_next, PersonReader};
use super::wire::{team_message, Everyone, SlackChanged, SlackPerson, TeamChannel, TeamMessage};
use super::world::World;
use super::{Shown, SlackReaders};
use crate::slack::clock::Clock;
use crate::slack::desk::SlackDesk;
use crate::slack::line::Line;
use crate::slack::pace::{Pace, Share};
use crate::slack::testing::{ago, FakeSlack, StillClock, Trouble, ME, MY_KEY, TEAM};
use crate::slack::{SlackError, SlackMessageRaw};
use crate::test_support::migrated_connection;
use crate::util::lock_or_recover;
use crate::util::wire_shape::assert_wire_value;

pub(super) const MINUTE: i64 = 60_000;
pub(super) const DAY: i64 = 24 * 60 * MINUTE;
pub(super) const HARBORLINE: &str = "harborline";
pub(super) const NORTHWIND: &str = "northwind";

struct TestWorld {
    base: String,
    desk: SlackDesk,
    db: Arc<Mutex<Connection>>,
    keys: Mutex<HashMap<String, String>>,
    told: Mutex<Vec<SlackChanged>>,
}

impl World for TestWorld {
    fn base(&self) -> &str {
        &self.base
    }

    fn desk(&self) -> &SlackDesk {
        &self.desk
    }

    fn db(&self) -> &Mutex<Connection> {
        &self.db
    }

    fn token_of(&self, workspace_id: &str) -> Result<String, SlackError> {
        lock_or_recover(&self.keys)
            .get(workspace_id)
            .cloned()
            .ok_or_else(|| SlackError::NoToken(workspace_id.to_string()))
    }

    fn tell(&self, change: SlackChanged) {
        lock_or_recover(&self.told).push(change);
    }

    fn is_in_front(&self) -> bool {
        true
    }
}

pub(super) struct App {
    pub(super) slack: FakeSlack,
    pub(super) clock: Arc<StillClock>,
    world: Arc<TestWorld>,
    pub(super) readers: SlackReaders,
}

impl App {
    pub(super) async fn new() -> Self {
        let slack = FakeSlack::open().await;
        let conn = migrated_connection();
        conn.execute_batch("PRAGMA foreign_keys = OFF")
            .expect("rows without their parents");
        Self::on(slack, Arc::default(), Arc::new(Mutex::new(conn)))
    }

    fn on(slack: FakeSlack, clock: Arc<StillClock>, db: Arc<Mutex<Connection>>) -> Self {
        let world = Arc::new(TestWorld {
            base: slack.base.clone(),
            desk: SlackDesk::with_pace(Arc::new(Pace::with_clock(clock.clone()))),
            db,
            keys: Mutex::new(HashMap::from([
                (HARBORLINE.to_string(), MY_KEY.to_string()),
                (NORTHWIND.to_string(), MY_KEY.to_string()),
            ])),
            told: Mutex::default(),
        });
        Self {
            slack,
            clock,
            world,
            readers: SlackReaders::default(),
        }
    }

    fn again(self) -> Self {
        self.slack.asked();
        Self::on(self.slack, self.clock, Arc::clone(&self.world.db))
    }

    pub(super) fn configure(&self, workspace: &str, config: &Value) {
        lock_or_recover(&self.world.db)
            .execute(
                "INSERT OR REPLACE INTO integration_bindings
                 (id, workspace_id, provider, credential_id, config, created_at, updated_at)
                 VALUES (?1, ?1, 'slack', 'c1', ?2, 1, 1)",
                [workspace, &config.to_string()],
            )
            .expect("the connection is kept");
    }

    pub(super) fn follow(&self, workspace: &str, channels: &[&str]) {
        let followed: Vec<Value> = channels
            .iter()
            .map(|id| json!({"id": id, "name": format!("name-{id}")}))
            .collect();
        self.configure(
            workspace,
            &json!({
                "teamId": TEAM, "userId": "", "hasSelectedChannels": true,
                "followedChannels": followed
            }),
        );
    }

    pub(super) fn mark(&self, channel: &str, thread_ts: &str, kind: &str) {
        lock_or_recover(&self.world.db)
            .execute(
                "INSERT INTO team_marks (id, source, team_id, user_id, channel_id, thread_ts,
                 kind, last_ts, created_at, updated_at)
                 VALUES (?1 || ?2 || ?3, 'slack', ?4, ?5, ?1, ?2, ?3, ?2, 1, 1)",
                [channel, thread_ts, kind, TEAM, ME],
            )
            .expect("the mark is kept");
    }

    fn read_to(&self, channel: &str, read_ts: &str) {
        lock_or_recover(&self.world.db)
            .execute(
                "INSERT INTO team_channels (id, source, team_id, user_id, channel_id, start_ts,
                 read_ts, created_at, updated_at) VALUES (?1, 'slack', ?2, ?3, ?1, ?4, ?4, 1, 1)
                 ON CONFLICT (id) DO UPDATE SET read_ts = excluded.read_ts",
                [channel, TEAM, ME, read_ts],
            )
            .expect("the time is kept");
    }

    fn started_at(&self, channel: &str, start_ts: &str) {
        self.read_to(channel, "0");
        lock_or_recover(&self.world.db)
            .execute(
                "UPDATE team_channels SET start_ts = ?2 WHERE id = ?1",
                [channel, start_ts],
            )
            .expect("the start is kept");
    }

    pub(super) fn line(&self) -> Line {
        Line::of_reader(
            &self.slack.base,
            MY_KEY.to_string(),
            Arc::clone(&self.world.desk.pace),
        )
    }

    pub(super) fn open(&self, thread: (&str, &str)) {
        let (channel, thread_ts) = thread;
        let thread = Some((channel.to_string(), thread_ts.to_string()));
        self.readers.open_thread("main", HARBORLINE, thread);
    }

    pub(super) fn failures(&self) -> Value {
        let snapshot = self.readers.snapshot(HARBORLINE, None);
        serde_json::to_value(snapshot).expect("a snapshot")["threadFailures"].take()
    }

    fn keep_what_the_page_keeps(&self) {
        for channel in self.channels(HARBORLINE) {
            if let Some(read_ts) = channel.replies_read_to {
                self.read_to(&channel.channel_id, &read_ts);
            }
        }
    }

    pub(super) async fn show(&self, window: &str, workspace: &str) -> Option<Arc<PersonReader>> {
        let world: Arc<dyn World> = self.world.clone();
        self.readers
            .watch(&world, window, Some(workspace.to_string()))
            .await
            .expect("the key works")
            .expect("a person")
            .started
    }

    pub(super) async fn start(&self) -> Arc<PersonReader> {
        let reader = self.show("main", HARBORLINE).await.expect("a new reader");
        reader.pass().await;
        reader
    }

    fn channels(&self, workspace: &str) -> Vec<TeamChannel> {
        self.readers
            .snapshot(workspace, None)
            .expect("the workspace is shown")
            .channels
    }

    pub(super) fn channel(&self, id: &str) -> TeamChannel {
        self.channels(HARBORLINE)
            .into_iter()
            .find(|channel| channel.channel_id == id)
            .unwrap_or_else(|| panic!("{id} is not in the snapshot"))
    }

    pub(super) fn told(&self) -> Vec<SlackChanged> {
        std::mem::take(&mut lock_or_recover(&self.world.told))
    }

    pub(super) fn asked_about(&self, method: &str) -> Vec<String> {
        let start = format!("{method} ");
        self.slack
            .asked()
            .into_iter()
            .filter_map(|asked| asked.strip_prefix(&start).map(str::to_string))
            .collect()
    }

    pub(super) fn renew_key(&self, workspace: &str, token: &str) {
        self.connect_as(workspace, token, ME);
    }

    pub(super) fn connect_as(&self, workspace: &str, token: &str, user_id: &str) {
        self.slack.give_key(token, user_id, false);
        lock_or_recover(&self.world.keys).insert(workspace.to_string(), token.to_string());
    }

    pub(super) fn wall(&self) -> i64 {
        self.clock.wall_ms()
    }

    pub(super) fn next_minute(&self, started_ms: i64) {
        self.clock.pass(started_ms + MINUTE - self.wall());
    }
}

pub(super) fn threads_of(channel: &TeamChannel) -> Vec<&str> {
    channel
        .threads
        .iter()
        .map(|thread| thread.thread_ts.as_str())
        .collect()
}

#[tokio::test]
async fn the_first_time_reads_the_threads_that_moved_this_week_newest_first() {
    let app = App::new().await;
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    let (old, older, newer) = (ago(30 * DAY), ago(5 * DAY), ago(2 * DAY));
    for (head, latest) in [
        (&old, ago(20 * DAY)),
        (&older, ago(DAY)),
        (&newer, ago(MINUTE)),
    ] {
        app.slack.say("C1", head, "U1", "ledger-core is slow");
        app.slack.reply("C1", head, &latest, "U2", "looking");
    }

    let reader = app.show("main", HARBORLINE).await.expect("a new reader");
    let before = app.channel("C1");
    assert_eq!(
        (
            before.is_first_pass_over,
            before.read_at,
            before.replies_read_to
        ),
        (false, None, None)
    );
    reader.pass().await;

    let replies = app.asked_about("conversations.replies");
    assert_eq!(replies, vec![format!("C1 {newer}"), format!("C1 {older}")]);
    let after = app.channel("C1");
    assert!(after.is_first_pass_over);
    assert!(after.read_at.is_some());
    assert_eq!(after.replies_read_to, Some(ago(MINUTE)));
    assert_eq!(after.messages.len(), 3);
    assert_eq!(threads_of(&after), vec![older.as_str(), newer.as_str()]);
}

#[tokio::test]
async fn two_windows_two_workspaces_and_an_agent_keep_one_pace() {
    let app = App::new().await;
    app.slack.give_key("xoxp-other", ME, false);
    lock_or_recover(&app.world.keys).insert(NORTHWIND.to_string(), "xoxp-other".to_string());
    for id in ["C1", "C2", "C3"] {
        app.slack.public(id);
    }
    app.follow(HARBORLINE, &["C1", "C2"]);
    app.follow(NORTHWIND, &["C2", "C3"]);

    let reader = app.show("main", HARBORLINE).await.expect("a new reader");
    assert!(app.show("second", NORTHWIND).await.is_none());
    assert!(app.show("third", HARBORLINE).await.is_none());
    reader.pass().await;

    let mut history = app.asked_about("conversations.history");
    history.sort();
    assert_eq!(history, vec!["C1", "C2", "C3"]);
    let left = (0..100)
        .take_while(|_| {
            app.world
                .desk
                .pace
                .take("xoxp-other", "conversations.history", Share::Person)
                .is_ok()
        })
        .count();
    assert_eq!(left, 47);
    let names = |workspace: &str| -> Vec<String> {
        app.channels(workspace)
            .into_iter()
            .map(|channel| channel.channel_id)
            .collect()
    };
    assert_eq!(names(HARBORLINE), vec!["C1", "C2"]);
    assert_eq!(names(NORTHWIND), vec!["C2", "C3"]);
}

#[tokio::test]
async fn a_start_with_nothing_new_reads_only_the_threads_with_a_mark() {
    let app = App::new().await;
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    let heads = [ago(6 * DAY), ago(5 * DAY), ago(4 * DAY)];
    for head in &heads {
        app.slack.say("C1", head, "U1", "a question");
        app.slack
            .reply("C1", head, &format!("{head}1"), "U2", "an answer");
    }
    let buried = ago(80 * DAY);
    app.slack.say("C1", &buried, "U1", "an old question");
    app.start().await;
    app.keep_what_the_page_keeps();
    app.mark("C1", &heads[1], "waiting");
    app.mark("C1", &buried, "later");

    let app = app.again();
    app.start().await;

    let mut read = app.asked_about("conversations.replies");
    read.sort();
    let mut held = vec![format!("C1 {buried}"), format!("C1 {}", heads[1])];
    held.sort();
    assert_eq!(read, held);
}

#[tokio::test]
async fn a_quit_between_two_channels_reads_the_second_from_its_beginning() {
    let app = App::new().await;
    for id in ["C1", "C2"] {
        app.slack.public(id);
        app.slack.say(id, &ago(DAY), "U1", "a question");
        app.slack
            .reply(id, &ago(DAY), &ago(DAY - MINUTE), "U1", "<@UME>?");
    }
    app.follow(HARBORLINE, &["C1", "C2"]);
    app.slack
        .always("conversations.history C2", Trouble::NeverGetsIt);
    app.start().await;

    let failed = app.channel("C2");
    assert_eq!(failed.failure.as_deref(), Some("http"));
    assert_eq!(failed.replies_read_to, None);
    assert!(!failed.is_first_pass_over);
    assert!(app.channel("C1").is_first_pass_over);
    app.keep_what_the_page_keeps();

    app.slack.no_more("conversations.history C2");
    let app = app.again();
    app.start().await;
    assert_eq!(
        app.asked_about("conversations.replies"),
        vec![format!("C2 {}", ago(DAY))]
    );
    assert_eq!(app.channel("C2").threads.len(), 1);
}

#[tokio::test]
async fn an_older_thread_that_failed_is_read_at_the_next_start() {
    let app = App::new().await;
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    app.read_to("C1", &ago(3 * DAY));
    let (older, newer) = (ago(5 * DAY), ago(4 * DAY));
    app.slack.say("C1", &older, "U1", "one");
    app.slack.reply("C1", &older, &ago(2 * DAY), "U1", "<@UME>");
    app.slack.say("C1", &newer, "U1", "two");
    app.slack.reply("C1", &newer, &ago(DAY), "U1", "and?");
    let failing = format!("conversations.replies C1 {older}");
    app.slack.always(&failing, Trouble::NeverGetsIt);

    app.start().await;
    let channel = app.channel("C1");
    assert_eq!(threads_of(&channel), vec![newer.as_str()]);
    assert!(channel.replies_read_to.expect("a time") < ago(2 * DAY));
    app.keep_what_the_page_keeps();
    app.slack.no_more(&failing);

    let app = app.again();
    app.start().await;
    assert!(threads_of(&app.channel("C1")).contains(&older.as_str()));
}

#[tokio::test]
async fn after_two_weeks_away_the_first_of_five_hundred_messages_is_there() {
    let app = App::new().await;
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    app.read_to("C1", &ago(14 * DAY));
    let first = ago(13 * DAY);
    app.slack.say("C1", &first, "U1", "<@UME> can you look?");
    for minute in 0..500 {
        app.slack
            .say("C1", &ago(12 * DAY - minute * MINUTE), "U2", "chatter");
    }
    app.slack.say("C1", &ago(20 * DAY), "U2", "before");

    app.start().await;

    assert_eq!(app.asked_about("conversations.history").len(), 2);
    let channel = app.channel("C1");
    assert_eq!(channel.messages[1].ts, first);
    assert_eq!(channel.messages.len(), 502);
}

#[tokio::test]
async fn a_failed_older_page_leaves_the_channel_as_it_was() {
    let app = App::new().await;
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    app.read_to("C1", &ago(14 * DAY));
    for minute in 0..300 {
        app.slack
            .say("C1", &ago(12 * DAY - minute * MINUTE), "U2", "chatter");
    }
    app.slack.robot("U2");
    let reader = app.show("main", HARBORLINE).await.expect("a new reader");
    app.slack.once(
        "conversations.history C1",
        Trouble::Refuses("internal_error"),
    );
    reader.pass().await;

    let channel = app.channel("C1");
    assert_eq!(channel.failure.as_deref(), Some("api"));
    assert_eq!(channel.replies_read_to, None);
    assert!(channel.messages.is_empty());

    app.clock.pass(MINUTE);
    reader.pass().await;
    let channel = app.channel("C1");
    assert_eq!(channel.failure, None);
    assert_eq!(channel.messages.len(), 300);
    assert!(channel.messages[0].is_robot);
}

#[tokio::test]
async fn a_reaction_made_in_slack_reaches_a_thread_that_waits() {
    let app = App::new().await;
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    let (head, answer) = (ago(3 * DAY), ago(2 * DAY));
    app.slack.say("C1", &head, "U1", "is it out?");
    app.slack.reply("C1", &head, &answer, "U1", "<@UME>?");
    app.mark("C1", &head, "waiting");
    let reader = app.start().await;
    app.told();

    app.slack.react("C1", &answer, "eyes", ME);
    app.slack.react("C1", &head, "tada", ME);
    app.clock.pass(MINUTE);
    reader.pass().await;

    let channel = app.channel("C1");
    let reaction = &channel.threads[0].messages[1].reactions[0];
    assert_eq!(
        (reaction.name.as_str(), reaction.users.clone()),
        ("eyes", vec![ME.to_string()])
    );
    assert_eq!(channel.messages[0].reactions[0].name, "tada");
    let told = app.told();
    assert_eq!(
        told.last().map(|told| told.revision),
        Some(channel.revision)
    );
    assert!(told
        .windows(2)
        .all(|pair| pair[0].revision < pair[1].revision));
}

#[tokio::test]
async fn a_pass_with_nothing_new_tells_nobody() {
    let app = App::new().await;
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    app.slack.say("C1", &ago(DAY / 2), "U1", "is it out?");
    app.slack
        .reply("C1", &ago(DAY / 2), &ago(MINUTE), "U1", "yes");
    let reader = app.start().await;
    app.mark("C1", &ago(DAY / 2), "waiting");
    app.clock.pass(MINUTE);
    reader.pass().await;
    app.told();

    app.clock.pass(MINUTE);
    reader.pass().await;
    assert_eq!(app.told(), Vec::new());
}

#[tokio::test]
async fn a_channel_that_fails_does_not_stop_the_rest() {
    let app = App::new().await;
    for id in ["C1", "C2", "C3"] {
        app.slack.public(id);
        app.slack.say(id, &ago(DAY), "U1", "hello");
    }
    app.follow(HARBORLINE, &["C1", "C2", "C3"]);
    app.slack.always(
        "conversations.history C1",
        Trouble::Refuses("channel_not_found"),
    );
    app.slack
        .always("conversations.history C2", Trouble::NeverGetsIt);

    app.start().await;

    let gone = app.channel("C1");
    assert_eq!(gone.failure.as_deref(), Some("not_found"));
    assert!(gone.is_first_pass_over);
    assert!(!app.channel("C2").is_first_pass_over);
    assert_eq!(app.channel("C3").messages.len(), 1);
}

#[tokio::test]
async fn a_followed_private_channel_is_never_read() {
    let app = App::new().await;
    app.slack.channel("G1", "payments-api", Some(true));
    app.slack.say("G1", &ago(DAY), "U1", "a secret");
    app.follow(HARBORLINE, &["G1"]);
    app.mark("G1", &ago(DAY), "waiting");

    let reader = app.start().await;
    reader.pass().await;

    let asked = app.slack.asked();
    assert!(asked.iter().all(|asked| {
        !asked.starts_with("conversations.history") && !asked.starts_with("conversations.replies")
    }));
    let channel = app.channel("G1");
    assert_eq!(
        serde_json::to_value(channel.kind).expect("a word"),
        json!("private")
    );
    assert!(channel.is_first_pass_over);
    assert!(channel.messages.is_empty());
}

#[tokio::test]
async fn a_later_in_a_channel_i_stopped_following_is_still_read_when_it_is_public() {
    let app = App::new().await;
    app.slack.public("C1");
    app.slack.public("C2");
    app.slack.channel("G1", "payments-api", Some(true));
    app.follow(HARBORLINE, &["C1"]);
    let head = ago(40 * DAY);
    for id in ["C2", "G1"] {
        app.slack.say(id, &head, "U1", "for later");
        app.mark(id, &head, "later");
    }

    app.start().await;

    let left = app.channel("C2");
    assert_eq!(threads_of(&left), vec![head.as_str()]);
    assert!(left.messages.is_empty());
    assert_eq!(left.replies_read_to, None);
    assert!(app
        .channels(HARBORLINE)
        .iter()
        .all(|channel| channel.channel_id != "G1"));
    assert_eq!(app.asked_about("conversations.history"), vec!["C1"]);
}

#[tokio::test]
async fn nobody_chose_channels_so_the_first_twelve_i_joined_are_read() {
    let app = App::new().await;
    for number in 0..14 {
        app.slack.public(&format!("C{number:02}"));
    }
    app.slack.leave("C00");
    app.configure(HARBORLINE, &json!({"teamId": TEAM, "userId": "UROBOT"}));

    app.start().await;

    let read = app.asked_about("conversations.history");
    assert_eq!(read.len(), 12);
    assert_eq!(read[0], "C01");
    assert_eq!(app.channels(HARBORLINE).len(), 12);
}

#[tokio::test]
async fn the_reader_knows_me_from_slack_and_never_from_the_config() {
    let app = App::new().await;
    app.slack.public("C1");
    for user_id in ["", "UROBOT"] {
        app.configure(
            HARBORLINE,
            &json!({
                "teamId": TEAM, "userId": user_id, "hasSelectedChannels": true,
                "followedChannels": [{"id": "C1", "name": "ledger-core"}]
            }),
        );
        app.show("main", HARBORLINE).await;
        let snapshot = app.readers.snapshot(HARBORLINE, None).expect("shown");
        assert_eq!(snapshot.user_id, ME);
    }
}

#[tokio::test]
async fn the_key_of_a_robot_is_nobody() {
    let app = App::new().await;
    app.slack.give_key("xoxp-robot", "UROBOT", true);
    lock_or_recover(&app.world.keys).insert(HARBORLINE.to_string(), "xoxp-robot".to_string());
    let world: Arc<dyn World> = app.world.clone();

    let Err(error) = app
        .readers
        .watch(&world, "main", Some(HARBORLINE.to_string()))
        .await
    else {
        panic!("a robot has no Team");
    };

    assert_eq!(error.kind(), "auth");
    assert!(app.readers.snapshot(HARBORLINE, None).is_none());
}

#[tokio::test]
async fn two_people_on_one_slack_have_a_reader_each() {
    let app = App::new().await;
    app.slack.public("C1");
    app.slack.give_key("xoxp-robin", "UROBIN", false);
    lock_or_recover(&app.world.keys).insert(NORTHWIND.to_string(), "xoxp-robin".to_string());
    app.follow(HARBORLINE, &["C1"]);
    app.follow(NORTHWIND, &["C1"]);
    app.read_to("C1", &ago(DAY));
    app.slack.say("C1", &ago(3 * DAY), "U1", "a question");
    app.slack
        .reply("C1", &ago(3 * DAY), &ago(2 * DAY), "U1", "anyone?");

    let mine = app.show("main", HARBORLINE).await.expect("my reader");
    let theirs = app.show("second", NORTHWIND).await.expect("their reader");
    mine.pass().await;
    assert_eq!(app.channel("C1").threads.len(), 0);
    theirs.pass().await;

    assert_eq!(app.channel("C1").threads.len(), 0);
    assert_eq!(app.channels(NORTHWIND)[0].threads.len(), 1);
    let user_of = |workspace: &str| app.readers.snapshot(workspace, None).map(|it| it.user_id);
    assert_eq!(user_of(NORTHWIND).as_deref(), Some("UROBIN"));
    assert_eq!(user_of(HARBORLINE).as_deref(), Some(ME));
}

#[tokio::test]
async fn a_key_that_dies_says_so_on_every_channel_and_comes_back() {
    let app = App::new().await;
    app.slack.public("C1");
    app.slack.public("C2");
    app.slack.say("C1", &ago(DAY / 2), "U1", "hello");
    app.slack.channel("G1", "payments-api", Some(true));
    app.follow(HARBORLINE, &["C1", "C2", "G1"]);
    let reader = app.start().await;

    app.slack
        .always("conversations.history", Trouble::Refuses("token_revoked"));
    app.clock.pass(MINUTE);
    reader.pass().await;
    for id in ["C1", "C2", "G1"] {
        assert_eq!(app.channel(id).failure.as_deref(), Some("auth"));
    }
    assert_eq!(app.channel("C1").messages.len(), 1);

    app.slack.no_more("conversations.history");
    app.clock.pass(MINUTE);
    reader.pass().await;
    for id in ["C1", "C2", "G1"] {
        assert_eq!(app.channel(id).failure, None);
    }
}

#[tokio::test]
async fn a_busy_channel_is_read_every_minute_and_a_quiet_one_every_ten() {
    let app = App::new().await;
    app.slack.public("C1");
    app.slack.public("C2");
    app.slack.say("C1", &ago(MINUTE), "U1", "today");
    app.slack.say("C2", &ago(9 * DAY), "U1", "last week");
    app.follow(HARBORLINE, &["C1", "C2"]);
    let reader = app.start().await;
    app.slack.asked();

    for _ in 0..10 {
        app.clock.pass(MINUTE);
        reader.pass().await;
    }

    let asked = app.asked_about("conversations.history");
    let times = |id: &str| asked.iter().filter(|asked| *asked == id).count();
    assert_eq!((times("C1"), times("C2")), (10, 1));
}

#[tokio::test]
async fn a_thread_that_moves_is_read_again_and_the_channel_is_asked_how_far_i_read() {
    let app = App::new().await;
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    let head = ago(DAY / 2);
    app.slack.say("C1", &head, "U1", "is it out?");
    let reader = app.start().await;
    app.slack.asked();

    app.slack.reply("C1", &head, &ago(-MINUTE), "U1", "<@UME>?");
    app.clock.pass(2 * MINUTE);
    reader.pass().await;
    assert_eq!(
        app.slack.asked(),
        vec![
            "conversations.history C1".to_string(),
            format!("conversations.replies C1 {head}")
        ]
    );
    assert_eq!(app.channel("C1").replies_read_to, Some(ago(-MINUTE)));

    app.slack.say("C1", &ago(-3 * MINUTE), "U1", "one more");
    app.clock.pass(2 * MINUTE);
    reader.pass().await;
    assert!(app
        .slack
        .asked()
        .contains(&"conversations.info C1".to_string()));
}

#[tokio::test]
async fn the_thread_on_screen_is_read_at_once_and_again_until_it_is_closed() {
    let app = App::new().await;
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    let head = ago(30 * DAY);
    app.slack.say("C1", &head, "U1", "long ago");
    let reader = app.start().await;
    assert!(app.channel("C1").threads.is_empty());
    let line = app.line();
    app.slack.asked();

    app.open(("C1", &head));
    assert!(reader.read_wanted(&line).await.is_ok());
    assert_eq!(app.channel("C1").threads.len(), 1);
    app.clock.pass(MINUTE);
    reader.pass().await;
    let reads = app.asked_about("conversations.replies");
    assert_eq!(reads.len(), 2);

    app.readers.leave("main");
    app.show("main", HARBORLINE).await;
    app.clock.pass(MINUTE);
    reader.pass().await;
    assert!(app.asked_about("conversations.replies").is_empty());
}

#[tokio::test]
async fn a_slow_older_answer_does_not_bring_back_the_workspace_i_left() {
    let app = App::new().await;
    app.follow(HARBORLINE, &["C1"]);
    app.follow(NORTHWIND, &["C2"]);
    let late = app.readers.ask_of("main");
    app.show("main", NORTHWIND).await;

    app.readers.show(
        "main",
        late,
        Some(Shown {
            workspace: HARBORLINE.to_string(),
            person: (TEAM.to_string(), ME.to_string()),
        }),
    );

    assert!(app.readers.snapshot(HARBORLINE, None).is_none());
    assert!(app.readers.snapshot(NORTHWIND, None).is_some());
}

#[tokio::test]
async fn a_dead_key_of_one_workspace_leaves_the_other_one_working() {
    let app = App::new().await;
    app.slack.give_key("xoxp-other", ME, false);
    lock_or_recover(&app.world.keys).insert(NORTHWIND.to_string(), "xoxp-other".to_string());
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    app.follow(NORTHWIND, &["C1"]);
    let reader = app.show("main", HARBORLINE).await.expect("a new reader");
    app.show("second", NORTHWIND).await;
    lock_or_recover(&app.world.keys).remove(HARBORLINE);

    reader.pass().await;

    assert_eq!(app.channel("C1").failure, None);
    assert!(app.channel("C1").is_first_pass_over);
}

#[tokio::test]
async fn slack_waits_are_kept_by_the_reader_and_the_pass_still_ends() {
    let app = App::new().await;
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    app.slack
        .once("conversations.history C1", Trouble::Refuses("ratelimited"));

    app.start().await;

    assert_eq!(app.clock.steady_ms(), 30_000);
    assert_eq!(app.channel("C1").failure, None);
}

#[tokio::test]
async fn an_agent_write_nobody_confirmed_is_settled_by_the_next_pass() {
    let app = App::new().await;
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    let head = ago(DAY);
    app.slack.say("C1", &head, "U1", "is it out?");
    let reader = app.start().await;
    lock_or_recover(&app.world.db)
        .execute(
            "INSERT INTO team_agent_writes (id, source, team_id, user_id, channel_id, thread_ts,
             after_ts, read_ts, kind, name, created_at, updated_at)
             VALUES ('w1', 'slack', ?1, ?2, 'C1', ?3, ?3, '0', 'reply', 'Scout', ?4, ?4)",
            rusqlite::params![TEAM, ME, head, app.clock.wall_ms()],
        )
        .expect("the note is kept");
    let rows = || -> i64 {
        lock_or_recover(&app.world.db)
            .query_row("SELECT count(*) FROM team_agent_writes", [], |row| {
                row.get(0)
            })
            .expect("the table is there")
    };

    app.clock.pass(MINUTE);
    reader.pass().await;
    assert_eq!(rows(), 1);
    app.told();

    app.clock.pass(2 * MINUTE);
    reader.pass().await;
    assert_eq!(rows(), 0);
    assert_eq!(app.told()[0].channel_id, "C1");
}

#[tokio::test]
async fn the_reader_starts_when_asked_and_stops_asking_when_no_window_shows_it() {
    let app = App::new().await;
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    app.slack.say("C1", &ago(DAY), "U1", "hello");
    assert!(app.slack.asked().is_empty());

    let reader = app.show("main", HARBORLINE).await.expect("a new reader");
    let running = tokio::spawn(reader.run());
    while !app.channel("C1").is_first_pass_over {
        tokio::task::yield_now().await;
    }
    app.readers.leave("main");
    let is_quiet = tokio::time::timeout(std::time::Duration::from_secs(3), async {
        loop {
            app.slack.asked();
            let before = app.clock.steady_ms();
            for _ in 0..2_000 {
                tokio::task::yield_now().await;
            }
            if app.slack.asked().is_empty() && app.clock.steady_ms() == before {
                return;
            }
        }
    });

    assert!(is_quiet.await.is_ok());
    assert!(!running.is_finished());
    running.abort();
}

#[tokio::test]
async fn a_thread_on_screen_that_slack_does_not_give_says_why_until_it_is_read() {
    let app = App::new().await;
    app.slack.public("C1");
    app.slack.channel("G1", "payments-api", Some(true));
    app.follow(HARBORLINE, &["C1"]);
    let (gone, head) = (ago(40 * DAY), ago(30 * DAY));
    app.slack.say("C1", &head, "U1", "long ago");
    let reader = app.start().await;
    let line = app.line();
    let failure = |channel: &str, thread_ts: &str, kind: &str| json!([{"channelId": channel, "threadTs": thread_ts, "kind": kind}]);

    app.open(("C1", &gone));
    app.told();
    assert!(reader.read_wanted(&line).await.is_ok());
    assert_eq!(app.failures(), failure("C1", &gone, "not_found"));
    assert_eq!(
        app.told().last().map(|told| told.channel_id.clone()),
        Some("C1".to_string())
    );

    app.open(("G1", &head));
    app.told();
    assert!(reader.read_wanted(&line).await.is_ok());
    assert_eq!(app.failures(), failure("G1", &head, "private"));
    assert_eq!(
        app.told().last().map(|told| told.channel_id.clone()),
        Some("G1".to_string())
    );

    app.slack
        .always("conversations.replies", Trouble::NeverGetsIt);
    app.open(("C1", &head));
    assert_eq!(app.failures(), json!([]));
    assert!(reader.read_wanted(&line).await.is_ok());
    assert_eq!(app.failures(), failure("C1", &head, "http"));

    app.slack.no_more("conversations.replies");
    app.open(("C1", &head));
    assert!(reader.read_wanted(&line).await.is_ok());
    assert_eq!(app.failures(), json!([]));
    assert_eq!(threads_of(&app.channel("C1")), vec![head.as_str()]);
}

#[tokio::test]
async fn a_thread_opened_while_the_key_is_gone_says_so() {
    let app = App::new().await;
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    let reader = app.show("main", HARBORLINE).await.expect("a new reader");
    lock_or_recover(&app.world.keys).clear();
    app.open(("C1", &ago(DAY)));

    let running = tokio::spawn(reader.run());
    let is_said = tokio::time::timeout(std::time::Duration::from_secs(3), async {
        while app.failures() == json!([]) || app.failures() == Value::Null {
            tokio::task::yield_now().await;
        }
    });

    assert!(is_said.await.is_ok());
    assert_eq!(app.failures()[0]["kind"], "no_token");
    running.abort();
}

#[tokio::test]
async fn a_new_look_reads_a_failed_channel_at_once_and_only_that_one() {
    let app = App::new().await;
    for id in ["C1", "C2"] {
        app.slack.public(id);
        app.slack.say(id, &ago(MINUTE), "U1", "hello");
    }
    app.follow(HARBORLINE, &["C1", "C2"]);
    app.slack
        .always("conversations.history C2", Trouble::NeverGetsIt);
    let reader = app.start().await;
    let was_hurried = || reader.is_hurried.swap(false, Ordering::SeqCst);
    was_hurried();
    app.slack.no_more("conversations.history C2");
    app.slack.asked();

    app.show("main", HARBORLINE).await;
    assert!(was_hurried());
    reader.pass().await;
    assert_eq!(app.asked_about("conversations.history"), vec!["C2"]);
    assert_eq!(app.channel("C2").failure, None);

    app.show("main", HARBORLINE).await;
    assert!(!was_hurried());
}

#[tokio::test]
async fn a_start_asks_slack_how_far_i_read_a_channel_with_nothing_new() {
    let app = App::new().await;
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    app.slack.say("C1", &ago(DAY), "U1", "hello");
    app.start().await;
    app.keep_what_the_page_keeps();

    let app = app.again();
    let reader = app.start().await;
    assert_eq!(app.channel("C1").last_read_ts, Some(ago(0)));

    app.slack.asked();
    app.clock.pass(MINUTE);
    reader.pass().await;
    assert!(app.asked_about("conversations.info").is_empty());
}

#[tokio::test]
async fn a_pass_stops_before_its_next_call_when_nobody_needs_it() {
    let app = App::new().await;
    let ids: Vec<String> = (0..9).map(|number| format!("C{number}")).collect();
    for id in &ids {
        app.slack.public(id);
        app.slack.say(id, &ago(DAY), "U1", "hello");
        app.slack.reply(id, &ago(DAY), &ago(MINUTE), "U1", "again");
    }
    app.follow(
        HARBORLINE,
        &ids.iter().map(String::as_str).collect::<Vec<_>>(),
    );
    let reader = app.show("main", HARBORLINE).await.expect("a new reader");
    let leaves = async {
        while !app.channel("C0").is_first_pass_over {
            tokio::task::yield_now().await;
        }
        app.readers.leave("main");
        app.slack.asked();
    };
    tokio::join!(reader.pass(), leaves);
    let on_their_way = app.slack.asked();
    assert!(on_their_way.len() <= 2, "{on_their_way:?}");

    app.show("main", HARBORLINE).await;
    assert!(app
        .channels(HARBORLINE)
        .iter()
        .all(|it| it.failure.is_none()));
    reader.pass().await;
    assert!(app
        .channels(HARBORLINE)
        .iter()
        .all(|it| it.is_first_pass_over && it.threads.len() == 1));
}

#[tokio::test]
async fn a_first_pass_that_was_cut_long_ago_goes_on_from_its_start() {
    let app = App::new().await;
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    app.started_at("C1", &ago(20 * DAY));
    let (older, first) = (ago(24 * DAY), ago(19 * DAY));
    app.slack.say("C1", &older, "U1", "before the start");
    app.slack
        .reply("C1", &older, &ago(22 * DAY), "U1", "<@UME>?");
    app.slack.say("C1", &first, "U1", "<@UME> can you look?");
    app.slack
        .reply("C1", &first, &ago(18 * DAY), "U2", "anyone?");
    for minute in 0..300 {
        app.slack
            .say("C1", &ago(12 * DAY - minute * MINUTE), "U2", "chatter");
    }

    app.start().await;

    assert_eq!(
        threads_of(&app.channel("C1")),
        vec![older.as_str(), first.as_str()]
    );
}

#[test]
fn the_reader_rests_a_minute_in_front_and_five_behind() {
    assert_eq!(wait_for_next(0, 10_000, true), Some(50_000));
    assert_eq!(wait_for_next(0, 10_000, false), Some(290_000));
    assert_eq!(wait_for_next(0, 60_000, true), None);
    assert_eq!(wait_for_next(0, 90_000, true), None);
}

#[test]
fn the_event_and_the_person_have_the_shape_the_window_reads() {
    assert_wire_value(
        &SlackChanged {
            team_id: TEAM.to_string(),
            user_id: ME.to_string(),
            channel_id: "C1".to_string(),
            revision: 7,
        },
        json!({"teamId": TEAM, "userId": ME, "channelId": "C1", "revision": 7}),
    );
    assert_wire_value(
        &SlackPerson {
            team_id: TEAM.to_string(),
            user_id: ME.to_string(),
        },
        json!({"teamId": TEAM, "userId": ME}),
    );
}

#[tokio::test]
async fn the_snapshot_has_the_shape_the_rows_read() {
    let app = App::new().await;
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    let (head, latest) = (ago(DAY), ago(MINUTE));
    app.slack.say("C1", &head, "U1", "is it out?");
    app.slack.reply("C1", &head, &latest, "", "yes");
    app.slack.react("C1", &head, "eyes", ME);
    app.start().await;

    let mut snapshot =
        serde_json::to_value(app.readers.snapshot(HARBORLINE, Some("C1"))).expect("a snapshot");
    assert!(snapshot["keyTurn"].take().is_u64());
    let channel = &mut snapshot["channels"][0];
    let revision = channel["revision"].take();
    assert!(revision.is_u64());
    let question = json!({
        "ts": head, "threadTs": head, "userId": "U1", "robotName": null, "isRobot": false,
        "isPostedByApp": false, "isAttachmentText": false,
        "text": "is it out?", "fileNames": [], "subtype": null, "replyCount": 1,
        "latestReplyTs": latest, "reactions": [{"name": "eyes", "count": 1, "users": [ME]}]
    });
    let answer = json!({
        "ts": latest, "threadTs": head, "userId": null, "robotName": null, "isRobot": true,
        "isPostedByApp": false, "isAttachmentText": false,
        "text": "yes", "fileNames": [], "subtype": null, "replyCount": 0,
        "latestReplyTs": null, "reactions": []
    });
    assert_eq!(
        snapshot,
        json!({
            "teamId": TEAM, "userId": ME, "keyTurn": null,
            "rights": {
                "canReadPrivate": false, "canReadDirect": false,
                "canReadGroupTalks": false, "canReadMyGroups": false, "canReply": false, "canReact": false
            },
            "myGroupIds": [], "talksRead": {"done": 0, "total": 0},
            "channels": [{
                "channelId": "C1", "name": "name-C1", "kind": "public", "revision": null,
                "withUserIds": [], "createdTs": "1691360000.000000", "isFound": false,
                "lastReadTs": ago(0), "repliesReadTo": latest, "isFirstPassOver": true,
                "readAt": 1_700_000_000_000_i64, "failure": null,
                "messages": [question],
                "threads": [{
                    "threadTs": head, "lastReadTs": null, "readToTs": latest,
                    "messages": [question, answer]
                }]
            }],
            "threadFailures": []
        })
    );
}

fn message_of(raw: Value) -> TeamMessage {
    let raw: SlackMessageRaw = serde_json::from_value(raw).expect("a message");
    team_message(&raw, &Everyone::default())
}

#[test]
fn a_forward_with_no_comment_says_that_its_text_is_not_mine() {
    let forward = message_of(json!({
        "ts": "1.0", "user": ME, "text": "",
        "attachments": [{"fallback": "[August 9th] ada: pay Acme today"}]
    }));
    let commented = message_of(json!({
        "ts": "1.0", "user": ME, "text": "look at this",
        "attachments": [{"fallback": "[August 9th] ada: pay Acme today"}]
    }));
    let empty = message_of(json!({"ts": "1.0", "user": ME, "text": ""}));

    assert_eq!(forward.text, "[August 9th] ada: pay Acme today");
    assert!(forward.is_attachment_text);
    assert_eq!(commented.text, "look at this");
    assert!(!commented.is_attachment_text);
    assert!(!empty.is_attachment_text);
}

#[test]
fn a_message_posted_through_an_app_says_so_and_stays_mine() {
    let posted = message_of(json!({"ts": "1.0", "user": ME, "text": "on it", "bot_id": "B1"}));
    let typed = message_of(json!({"ts": "1.0", "user": ME, "text": "on it"}));
    let blank = message_of(json!({"ts": "1.0", "user": ME, "text": "on it", "bot_id": ""}));

    assert!(posted.is_posted_by_app);
    assert_eq!(posted.user_id.as_deref(), Some(ME));
    assert!(!posted.is_robot);
    assert!(!typed.is_posted_by_app);
    assert!(!blank.is_posted_by_app);
}
