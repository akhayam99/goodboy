use serde_json::json;

use super::person::Key;
use super::room::next_revision;
use super::tests::{threads_of, App, DAY, HARBORLINE, MINUTE, NORTHWIND};
use super::wire::{TalksRead, TeamSnapshot};
use crate::slack::testing::{ago, Trouble, EVERY_SCOPE, ME, START_WALL_MS, TEAM};
use crate::slack::{validate_connection, Rights, TALK};

const NEW_TALK: i64 = START_WALL_MS - 100 * DAY;

fn snapshot_of(app: &App, workspace: &str) -> TeamSnapshot {
    app.readers.snapshot(workspace, None).expect("a snapshot")
}

fn ids_of(app: &App, workspace: &str) -> Vec<String> {
    snapshot_of(app, workspace)
        .channels
        .into_iter()
        .map(|channel| channel.channel_id)
        .collect()
}

fn words_of(app: &App, workspace: &str) -> String {
    serde_json::to_string(&snapshot_of(app, workspace)).expect("a text")
}

fn follow_and_tell(app: &App, workspace: &str, channels: &[&str], is_told: bool) {
    let followed: Vec<_> = channels
        .iter()
        .map(|id| json!({"id": id, "name": id}))
        .collect();
    app.configure(
        workspace,
        &json!({
            "teamId": TEAM, "userId": ME, "hasSelectedChannels": true,
            "followedChannels": followed, "isToldWhenNamed": is_told
        }),
    );
}

#[tokio::test]
async fn a_key_with_the_permission_reads_the_private_channel_i_follow() {
    let app = App::new().await;
    app.slack.grant(EVERY_SCOPE);
    app.slack.channel("G1", "payments-api", Some(true));
    app.slack.channel("G2", "ledger-core", Some(true));
    for id in ["G1", "G2"] {
        app.slack.say(id, &ago(DAY), "U1", "a plan");
    }
    app.follow(HARBORLINE, &["G1"]);

    app.start().await;

    assert_eq!(app.channel("G1").messages.len(), 1);
    assert_eq!(app.asked_about("conversations.history"), vec!["G1"]);
    assert_eq!(ids_of(&app, HARBORLINE), vec!["G1"]);
}

#[tokio::test]
async fn an_old_key_keeps_its_public_channels_and_asks_for_nothing_more() {
    let app = App::new().await;
    app.slack
        .grant("channels:read,channels:history,users:read,chat:write,reactions:write");
    app.slack.public("C1");
    app.slack.channel("G1", "payments-api", Some(true));
    app.slack.talk("D1", "U1", NEW_TALK);
    app.slack.group("CGROUP");
    for id in ["C1", "G1", "D1", "CGROUP"] {
        app.slack.say(id, &ago(MINUTE), "U1", "hello");
    }
    app.follow(HARBORLINE, &["C1", "G1"]);

    app.start().await;

    let asked = app.slack.asked();
    let of = |method: &str| -> Vec<&String> {
        asked
            .iter()
            .filter(|asked| asked.starts_with(method))
            .collect()
    };
    assert_eq!(
        of("conversations.history"),
        vec!["conversations.history C1"]
    );
    assert!(of("usergroups.list").is_empty());
    assert_eq!(of("users.conversations").len(), 1);
    assert_eq!(app.channel("C1").messages.len(), 1);
    assert!(app.channel("G1").messages.is_empty());
    assert_eq!(ids_of(&app, HARBORLINE), vec!["C1", "G1"]);
}

#[tokio::test]
async fn a_channel_the_key_may_not_read_does_not_look_like_a_dead_key() {
    let app = App::new().await;
    app.slack.public("C1");
    app.slack.public("C2");
    app.slack.say("C1", &ago(MINUTE), "U1", "hello");
    app.slack.say("C2", &ago(MINUTE), "U1", "hello");
    app.slack.always(
        "conversations.history C2",
        Trouble::Refuses("missing_scope"),
    );
    app.follow(HARBORLINE, &["C2", "C1"]);

    app.start().await;

    assert_eq!(app.channel("C2").failure.as_deref(), Some("scope"));
    assert_eq!(app.channel("C1").failure, None);
    assert_eq!(app.channel("C1").messages.len(), 1);
}

#[tokio::test]
async fn a_new_key_opens_what_the_old_one_could_not_and_an_older_one_closes_it() {
    let app = App::new().await;
    app.slack.channel("G1", "payments-api", Some(true));
    app.slack.talk("D1", "U1", NEW_TALK);
    app.slack.say("G1", &ago(DAY), "U1", "a plan");
    app.slack.say("D1", &ago(MINUTE), "U1", "are you there?");
    app.follow(HARBORLINE, &["G1"]);
    let reader = app.start().await;
    assert!(app.channel("G1").messages.is_empty());

    app.slack.grant(EVERY_SCOPE);
    app.renew_key(HARBORLINE, "xoxp-new");
    reader.pass().await;
    assert_eq!(app.channel("G1").messages.len(), 1);
    assert_eq!(app.channel("D1").messages.len(), 1);

    app.slack.grant("channels:read,channels:history");
    app.renew_key(HARBORLINE, "xoxp-older");
    reader.pass().await;
    assert!(app.channel("G1").messages.is_empty());
    assert_eq!(ids_of(&app, HARBORLINE), vec!["G1"]);
    assert!(!words_of(&app, HARBORLINE).contains("are you there?"));
}

fn writes_of(app: &App, workspace: &str) -> (Option<bool>, Option<bool>) {
    let rights = snapshot_of(app, workspace).rights;
    (rights.can_reply, rights.can_react)
}

#[tokio::test]
async fn a_key_connected_again_says_at_once_what_it_may_write_and_every_window_hears_it() {
    let app = App::new().await;
    app.slack.grant("channels:read,channels:history");
    app.slack.public("C1");
    app.follow(HARBORLINE, &["C1"]);
    app.start().await;
    assert_eq!(writes_of(&app, HARBORLINE), (Some(false), Some(false)));
    app.told();

    app.slack
        .grant("channels:read,channels:history,chat:write,reactions:write");
    app.renew_key(HARBORLINE, "xoxp-new");
    app.show("main", HARBORLINE).await;

    assert_eq!(writes_of(&app, HARBORLINE), (Some(true), Some(true)));
    assert_eq!(app.told().len(), 1);
    app.show("second", HARBORLINE).await;
    assert_eq!(app.told().len(), 0);
}

#[tokio::test]
async fn an_old_key_that_answers_late_never_takes_the_place_of_the_new_one() {
    let app = App::new().await;
    app.slack.grant("channels:read,channels:history");
    app.follow(HARBORLINE, &["C1"]);
    let reader = app.start().await;
    let asked_before = next_revision();
    let old = Key {
        mark: "old".to_string(),
        rights: Rights::of_scopes(Some(&["channels:history".to_string()])),
    };

    app.slack
        .grant("channels:read,channels:history,chat:write,reactions:write");
    app.renew_key(HARBORLINE, "xoxp-new");
    app.show("main", HARBORLINE).await;
    let turn = snapshot_of(&app, HARBORLINE).key_turn;
    app.told();
    reader.learn(HARBORLINE, old, asked_before);

    assert_eq!(writes_of(&app, HARBORLINE), (Some(true), Some(true)));
    assert_eq!(snapshot_of(&app, HARBORLINE).key_turn, turn);
    assert_eq!(app.told().len(), 0);
}

#[tokio::test]
async fn another_key_with_the_same_rights_is_told_to_every_window_once() {
    let app = App::new().await;
    app.slack.grant("channels:read,channels:history,chat:write");
    app.follow(HARBORLINE, &["C1"]);
    app.start().await;
    let before = snapshot_of(&app, HARBORLINE).key_turn;
    app.told();
    app.show("second", HARBORLINE).await;
    assert_eq!(snapshot_of(&app, HARBORLINE).key_turn, before);
    assert_eq!(app.told().len(), 0);

    app.renew_key(HARBORLINE, "xoxp-new");
    app.show("main", HARBORLINE).await;

    assert!(snapshot_of(&app, HARBORLINE).key_turn > before);
    assert_eq!(app.told().len(), 1);
}

#[tokio::test]
async fn the_same_key_made_again_with_more_permissions_is_learned_when_it_is_checked() {
    let app = App::new().await;
    app.slack.grant("channels:read,channels:history");
    app.follow(HARBORLINE, &["C1"]);
    app.start().await;
    assert_eq!(writes_of(&app, HARBORLINE), (Some(false), Some(false)));

    app.slack
        .grant("channels:read,channels:history,chat:write,reactions:write");
    validate_connection(&app.line())
        .await
        .expect("the key works");
    app.show("main", HARBORLINE).await;

    assert_eq!(writes_of(&app, HARBORLINE), (Some(true), Some(true)));
}

#[tokio::test]
async fn two_workspaces_of_one_person_say_what_their_own_key_may_write() {
    let app = App::new().await;
    app.slack.grant("channels:read,channels:history,chat:write");
    app.follow(HARBORLINE, &["C1"]);
    app.follow(NORTHWIND, &["C1"]);
    app.start().await;

    app.slack.grant("channels:read,channels:history");
    app.renew_key(NORTHWIND, "xoxp-other");
    app.show("second", NORTHWIND).await;

    assert_eq!(writes_of(&app, HARBORLINE), (Some(true), Some(false)));
    assert_eq!(writes_of(&app, NORTHWIND), (Some(false), Some(false)));
}

#[tokio::test]
async fn direct_messages_are_read_without_being_followed() {
    let app = App::new().await;
    app.slack.grant(EVERY_SCOPE);
    app.slack.talk("D1", "U1", NEW_TALK);
    app.slack.group("CGROUP");
    app.slack.say("D1", &ago(MINUTE), "U1", "are you there?");
    app.slack
        .say("CGROUP", &ago(MINUTE), "U2", "the three of us");
    app.slack.read_up_to("D1", &ago(DAY));
    app.follow(HARBORLINE, &[]);

    app.start().await;

    let wire = serde_json::to_value(app.channel("D1")).expect("a channel");
    assert_eq!(wire["kind"], "direct");
    assert_eq!(wire["withUserIds"], json!(["U1"]));
    assert_eq!(wire["lastReadTs"], ago(DAY));
    assert_eq!(wire["createdTs"], format!("{}.000000", NEW_TALK / 1_000));
    let group = serde_json::to_value(app.channel("CGROUP")).expect("a channel");
    assert_eq!(group["kind"], "group");
    assert_eq!(
        snapshot_of(&app, HARBORLINE).talks_read,
        TalksRead { done: 2, total: 2 }
    );
}

#[tokio::test]
async fn hundreds_of_direct_messages_leave_the_followed_channels_their_minute() {
    let app = App::new().await;
    app.slack.grant(EVERY_SCOPE);
    let followed: Vec<String> = (0..30).map(|number| format!("C{number:02}")).collect();
    for id in &followed {
        app.slack.public(id);
        app.slack.say(id, &ago(MINUTE), "U1", "today");
    }
    for number in 0..300 {
        let id = format!("D{number:03}");
        app.slack.talk(&id, "U1", NEW_TALK);
        app.slack.say(&id, &ago(DAY), "U1", "hello");
    }
    app.follow(
        HARBORLINE,
        &followed.iter().map(String::as_str).collect::<Vec<_>>(),
    );
    let reader = app.start().await;
    app.slack.asked();

    for _ in 0..5 {
        let started = app.wall();
        app.next_minute(started);
        let started = app.wall();
        reader.pass().await;
        assert!(app.wall() - started < MINUTE);
        let asked = app.asked_about("conversations.history");
        let own = asked.iter().filter(|id| id.starts_with('C')).count();
        let talks = asked.len() - own;
        assert_eq!(own, 30);
        assert!((5..=10).contains(&talks), "{talks} direct messages");
    }
}

#[tokio::test]
async fn every_direct_message_is_read_once_and_only_the_alive_ones_every_minute() {
    let app = App::new().await;
    app.slack.grant(EVERY_SCOPE);
    for number in 0..60 {
        let id = format!("D{number:02}");
        app.slack.talk(&id, "U1", NEW_TALK);
        app.slack.say(&id, &ago(20 * DAY), "U1", "long ago");
    }
    app.slack.say("D59", &ago(MINUTE), "U1", "today");
    app.follow(HARBORLINE, &[]);
    let reader = app.start().await;
    for _ in 0..4 {
        app.clock.pass(MINUTE);
        reader.pass().await;
    }
    assert_eq!(
        snapshot_of(&app, HARBORLINE).talks_read,
        TalksRead {
            done: 60,
            total: 60
        }
    );
    app.slack.asked();

    for _ in 0..5 {
        app.clock.pass(MINUTE);
        reader.pass().await;
    }

    assert_eq!(app.asked_about("conversations.history"), vec!["D59"; 5]);
}

#[tokio::test]
async fn a_direct_message_from_somebody_new_is_found_while_the_app_is_open() {
    let app = App::new().await;
    app.slack.grant(EVERY_SCOPE);
    app.follow(HARBORLINE, &[]);
    let reader = app.start().await;

    app.slack.talk("D7", "U7", START_WALL_MS);
    app.slack.say("D7", &ago(0), "U7", "we never spoke");
    app.clock.pass(5 * MINUTE);
    reader.pass().await;

    assert_eq!(app.channel("D7").messages.len(), 1);
}

#[tokio::test]
async fn a_direct_message_on_screen_is_read_at_once() {
    let app = App::new().await;
    app.slack.grant(EVERY_SCOPE);
    app.slack.talk("D1", "U1", NEW_TALK);
    app.slack.say("D1", &ago(20 * DAY), "U1", "long ago");
    app.follow(HARBORLINE, &[]);
    let reader = app.start().await;
    app.slack.say("D1", &ago(0), "U1", "now");

    app.open(("D1", TALK));
    reader.read_wanted(&app.line()).await.expect("read");

    assert_eq!(app.channel("D1").messages.len(), 2);
    assert_eq!(app.failures(), json!([]));
}

#[tokio::test]
async fn a_direct_message_that_fails_waits_and_the_others_go_on() {
    let app = App::new().await;
    app.slack.grant(EVERY_SCOPE);
    for id in ["D1", "D2"] {
        app.slack.talk(id, "U1", NEW_TALK);
        app.slack.say(id, &ago(MINUTE), "U1", "hello");
    }
    app.slack
        .always("conversations.history D1", Trouble::Refuses("fatal_error"));
    app.follow(HARBORLINE, &[]);
    let reader = app.start().await;
    app.clock.pass(MINUTE);
    reader.pass().await;

    let asked = app.asked_about("conversations.history");
    assert_eq!(asked.iter().filter(|id| *id == "D1").count(), 1);
    assert_eq!(app.channel("D2").messages.len(), 1);
    assert_eq!(app.channel("D1").failure.as_deref(), Some("api"));
}

#[tokio::test]
async fn my_groups_are_the_ones_i_am_in() {
    let app = App::new().await;
    app.slack.grant(EVERY_SCOPE);
    app.slack.user_group("S1", &["U1", ME]);
    app.slack.user_group("S2", &["U1"]);
    app.follow(HARBORLINE, &[]);

    app.start().await;

    assert_eq!(snapshot_of(&app, HARBORLINE).my_group_ids, vec!["S1"]);
}

#[tokio::test]
async fn my_name_in_a_channel_i_do_not_follow_is_found_and_nothing_else_of_it() {
    let app = App::new().await;
    for id in ["C1", "C2", "C3"] {
        app.slack.public(id);
    }
    app.slack.channel("G1", "payments-api", Some(true));
    let (named, chatter, thread) = (ago(2 * DAY), ago(DAY), ago(5 * DAY));
    app.slack.say("C2", &named, "U1", "<@UME> can you look?");
    app.slack.say("C2", &chatter, "U2", "the lunch is here");
    app.slack.say("C2", &thread, "U2", "a long talk");
    app.slack
        .reply("C2", &thread, &ago(MINUTE), "U1", "ask <@UME|robin>");
    app.slack.say("C3", &chatter, "U2", "nobody is named here");
    app.slack.say("G1", &chatter, "U2", "<@UME> in private");
    follow_and_tell(&app, HARBORLINE, &["C1"], true);

    let reader = app.start().await;
    app.clock.pass(MINUTE);
    reader.pass().await;

    let found = app.channel("C2");
    assert!(found.is_found && found.messages.is_empty());
    assert_eq!(threads_of(&found), vec![thread.as_str(), named.as_str()]);
    assert_eq!(ids_of(&app, HARBORLINE), vec!["C1", "C2"]);
    let words = words_of(&app, HARBORLINE);
    for hidden in ["lunch", "nobody", "in private"] {
        assert!(!words.contains(hidden));
    }
}

#[tokio::test]
async fn nobody_looks_for_my_name_while_the_switch_is_off() {
    let app = App::new().await;
    app.slack.public("C1");
    app.slack.public("C2");
    app.slack.say("C2", &ago(DAY), "U1", "<@UME> can you look?");
    app.follow(HARBORLINE, &["C1"]);
    let reader = app.start().await;
    assert_eq!(app.asked_about("conversations.history"), vec!["C1"]);

    follow_and_tell(&app, HARBORLINE, &["C1"], true);
    app.clock.pass(MINUTE);
    reader.pass().await;
    assert_eq!(ids_of(&app, HARBORLINE), vec!["C1", "C2"]);

    follow_and_tell(&app, HARBORLINE, &["C1"], false);
    app.clock.pass(MINUTE);
    reader.pass().await;
    assert_eq!(ids_of(&app, HARBORLINE), vec!["C1"]);
}

#[tokio::test]
async fn a_workspace_that_did_not_ask_sees_no_row_of_a_channel_it_does_not_follow() {
    let app = App::new().await;
    app.slack.public("C1");
    app.slack.public("C2");
    app.slack.say("C2", &ago(DAY), "U1", "<@UME> can you look?");
    follow_and_tell(&app, HARBORLINE, &["C1"], true);
    follow_and_tell(&app, NORTHWIND, &["C1"], false);
    let reader = app.show("main", HARBORLINE).await.expect("a new reader");
    app.show("second", NORTHWIND).await;
    reader.pass().await;

    assert_eq!(ids_of(&app, HARBORLINE), vec!["C1", "C2"]);
    assert!(!words_of(&app, NORTHWIND).contains("can you look?"));
}

#[tokio::test]
async fn each_other_channel_is_asked_once_every_half_hour() {
    let app = App::new().await;
    for number in 0..12 {
        let id = format!("C{number:02}");
        app.slack.public(&id);
        app.slack.say(&id, &ago(DAY), "U1", "chatter");
    }
    follow_and_tell(&app, HARBORLINE, &["C00"], true);
    let reader = app.start().await;
    for _ in 0..28 {
        app.clock.pass(MINUTE);
        reader.pass().await;
    }

    let asked = app.asked_about("conversations.history");
    for number in 1..12 {
        let id = format!("C{number:02}");
        assert_eq!(asked.iter().filter(|asked| **asked == id).count(), 1);
    }
    assert!(app.asked_about("conversations.replies").is_empty());
}

#[tokio::test]
async fn a_name_in_a_thread_that_did_not_answer_is_asked_for_again() {
    let app = App::new().await;
    app.slack.public("C1");
    app.slack.public("C2");
    let named = ago(DAY);
    app.slack.say("C2", &named, "U1", "<@UME> can you look?");
    app.slack
        .always("conversations.replies C2", Trouble::NeverGetsIt);
    follow_and_tell(&app, HARBORLINE, &["C1"], true);
    let reader = app.start().await;
    assert_eq!(ids_of(&app, HARBORLINE), vec!["C1"]);
    assert_eq!(app.asked_about("conversations.replies").len(), 1);

    app.slack.no_more("conversations.replies C2");
    app.clock.pass(MINUTE);
    reader.pass().await;

    assert_eq!(threads_of(&app.channel("C2")), vec![named.as_str()]);
}

#[tokio::test]
async fn a_name_is_asked_for_again_when_slack_itself_breaks() {
    for error in ["internal_error", "fatal_error", "service_unavailable"] {
        let app = App::new().await;
        app.slack.public("C1");
        app.slack.public("C2");
        let named = ago(DAY);
        app.slack.say("C2", &named, "U1", "<@UME> can you look?");
        app.slack
            .always("conversations.replies C2", Trouble::Refuses(error));
        follow_and_tell(&app, HARBORLINE, &["C1"], true);
        let reader = app.start().await;
        assert_eq!(ids_of(&app, HARBORLINE), vec!["C1"], "{error}");

        app.slack.no_more("conversations.replies C2");
        app.clock.pass(MINUTE);
        reader.pass().await;

        assert_eq!(
            ids_of(&app, HARBORLINE),
            vec!["C1", "C2"],
            "{error} lost the mention"
        );
        assert_eq!(threads_of(&app.channel("C2")), vec![named.as_str()]);
    }
}

#[tokio::test]
async fn a_found_channel_that_is_gone_does_not_hold_back_the_next_one() {
    let app = App::new().await;
    for id in ["C1", "C2", "C3"] {
        app.slack.public(id);
        app.slack.say(id, &ago(DAY), "U1", "<@UME> can you look?");
    }
    app.slack.always(
        "conversations.info C2",
        Trouble::Refuses("channel_not_found"),
    );
    follow_and_tell(&app, HARBORLINE, &["C1"], true);
    let reader = app.start().await;
    for _ in 0..3 {
        app.clock.pass(MINUTE);
        reader.pass().await;
    }

    assert_eq!(ids_of(&app, HARBORLINE), vec!["C1", "C3"]);
    let asked = app.asked_about("conversations.info");
    assert_eq!(asked.iter().filter(|id| *id == "C2").count(), 1);
}

#[tokio::test]
async fn a_name_found_before_a_quit_is_there_after_it() {
    let app = App::new().await;
    app.slack.public("C1");
    app.slack.public("C2");
    let named = ago(20 * DAY);
    app.slack.say("C2", &named, "U1", "<@UME> can you look?");
    follow_and_tell(&app, HARBORLINE, &["C1"], true);
    app.mark("C2", &named, "waiting");

    app.start().await;

    let found = app.channel("C2");
    assert!(found.is_found);
    assert_eq!(threads_of(&found), vec![named.as_str()]);
}
