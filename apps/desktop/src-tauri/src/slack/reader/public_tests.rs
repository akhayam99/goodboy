use serde_json::json;

use super::public::PublicChannels;
use super::tests::{App, HARBORLINE};
use crate::slack::testing::{ago, Trouble, ME, TEAM};

fn ids(channels: &[&str]) -> Vec<String> {
    channels.iter().map(ToString::to_string).collect()
}

async fn app_with_a_thread() -> (App, String) {
    let app = App::new().await;
    let head = ago(5_000);
    app.slack.public("C1");
    app.slack.say("C1", &head, "U1", "is the export safe?");
    app.slack.reply("C1", &head, &ago(4_000), ME, "yes");
    app.follow(HARBORLINE, &["C1"]);
    app.start().await;
    app.slack.asked();
    (app, head)
}

#[tokio::test]
async fn only_the_channels_slack_calls_public_now_come_back() {
    let (app, _) = app_with_a_thread().await;
    app.slack.channel("C2", "payroll", Some(true));
    app.slack.group("G1");
    app.slack.talk("D1", "U1", 0);
    app.slack.channel("C3", "no-word", None);
    app.slack.public("C4");
    app.slack
        .always("conversations.info C4", Trouble::NeverGetsIt);

    let answer = app
        .readers
        .public_channels(HARBORLINE, ids(&["C1", "C2", "G1", "D1", "C3", "C4"]))
        .await
        .expect("an answer");

    assert_eq!(
        answer,
        Some(PublicChannels {
            team_id: TEAM.to_string(),
            user_id: ME.to_string(),
            public_ids: ids(&["C1"]),
            unsure_ids: ids(&["C3", "C4"]),
        })
    );
}

#[tokio::test]
async fn a_public_thread_comes_back_in_the_shape_of_the_page() {
    let (app, head) = app_with_a_thread().await;

    let answer = app
        .readers
        .public_thread(HARBORLINE, "C1", &head)
        .await
        .expect("an answer");

    assert_eq!(
        serde_json::to_value(answer).expect("an answer"),
        json!({
            "teamId": TEAM, "userId": ME,
            "messages": [
                {
                    "ts": head, "threadTs": head, "userId": "U1", "robotName": null,
                    "isRobot": false, "isPostedByApp": false,
                    "isAttachmentText": false, "text": "is the export safe?", "fileNames": [],
                    "subtype": null, "replyCount": 1, "latestReplyTs": ago(4_000), "reactions": []
                },
                {
                    "ts": ago(4_000), "threadTs": head, "userId": ME, "robotName": null,
                    "isRobot": false, "isPostedByApp": false,
                    "isAttachmentText": false, "text": "yes", "fileNames": [], "subtype": null,
                    "replyCount": 0, "latestReplyTs": null, "reactions": []
                }
            ]
        })
    );
}

#[tokio::test]
async fn a_channel_that_turned_private_after_the_list_is_not_read() {
    let (app, head) = app_with_a_thread().await;
    app.slack.channel("C1", "ledger-core", Some(true));

    let answer = app
        .readers
        .public_thread(HARBORLINE, "C1", &head)
        .await
        .expect("an answer")
        .expect("the same person");

    assert!(answer.messages.is_none());
    assert!(app.asked_about("conversations.replies").is_empty());
}

#[tokio::test]
async fn a_channel_slack_does_not_vouch_for_is_an_error_and_is_not_read() {
    let (app, head) = app_with_a_thread().await;
    app.slack.channel("C1", "ledger-core", None);

    let answer = app.readers.public_thread(HARBORLINE, "C1", &head).await;

    assert!(answer.is_err());
    assert!(app.asked_about("conversations.replies").is_empty());
}

#[tokio::test]
async fn slack_connected_as_somebody_else_answers_nothing() {
    let (app, head) = app_with_a_thread().await;
    app.connect_as(HARBORLINE, "xoxp-omar", "UOMAR");

    let channels = app.readers.public_channels(HARBORLINE, ids(&["C1"])).await;
    let thread = app.readers.public_thread(HARBORLINE, "C1", &head).await;

    assert_eq!(channels.expect("an answer"), None);
    assert!(thread.expect("an answer").is_none());
}

#[tokio::test]
async fn a_workspace_nobody_looks_at_answers_nothing() {
    let (app, head) = app_with_a_thread().await;

    let thread = app.readers.public_thread("cascadia", "C1", &head).await;

    assert!(thread.expect("an answer").is_none());
}
