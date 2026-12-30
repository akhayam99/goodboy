use std::sync::Arc;

use super::*;
use crate::slack::agent_check::{
    check_before_the_person, check_one_write, A_POST_MAY_STILL_LAND_MS,
};
use crate::slack::agent_reaction::{add_agent_reaction, AgentReaction};
use crate::slack::pace::{Pace, Share};
use crate::slack::post_reply;
use crate::slack::testing::{ago, FakeSlack, StillClock, Trouble, ME, MY_KEY};
use crate::test_support::migrated_connection;

const DAY: i64 = 24 * 60 * 60_000;
const WORDS: &str = "ledger-core is out";

#[derive(Debug, PartialEq, Eq)]
struct Row {
    thread_ts: String,
    after_ts: String,
    read_ts: String,
    message_ts: Option<String>,
    kind: String,
    emoji: Option<String>,
    name: String,
}

struct Shop {
    slack: FakeSlack,
    clock: Arc<StillClock>,
    desk: SlackDesk,
    db: Mutex<Connection>,
    head: String,
    newest: String,
}

impl Shop {
    async fn open() -> Self {
        let slack = FakeSlack::open().await;
        slack.public("C1");
        let (head, newest) = (ago(3 * DAY), ago(DAY));
        slack.say("C1", &head, "U1", "is it out?");
        slack.reply("C1", &head, &newest, "U1", "<@UME>?");
        let clock = Arc::new(StillClock::default());
        Self {
            slack,
            desk: SlackDesk::with_pace(Arc::new(Pace::with_clock(clock.clone()))),
            clock,
            db: Mutex::new(migrated_connection()),
            head,
            newest,
        }
    }

    fn line(&self) -> Line {
        Line::of_test(&self.slack.base, MY_KEY, Arc::clone(&self.desk.pace))
    }

    fn reply_to(&self, thread_ts: &str) -> AgentReply {
        AgentReply {
            channel: "C1".to_string(),
            thread_ts: thread_ts.to_string(),
            text: WORDS.to_string(),
            signature: Some("_Written by Goodboy_".to_string()),
        }
    }

    async fn post(&self) -> Result<AgentAnswer, SlackError> {
        self.post_to(&self.head.clone()).await
    }

    async fn post_to(&self, thread_ts: &str) -> Result<AgentAnswer, SlackError> {
        let line = self.line();
        let way = AgentWay {
            line: &line,
            desk: &self.desk,
            db: &self.db,
            agent: "Scout",
        };
        post_agent_reply(&way, self.reply_to(thread_ts)).await
    }

    async fn react(&self) -> Result<AgentAnswer, SlackError> {
        let line = self.line();
        let way = AgentWay {
            line: &line,
            desk: &self.desk,
            db: &self.db,
            agent: "Scout",
        };
        let reaction = AgentReaction {
            channel: "C1".to_string(),
            message_ts: self.newest.clone(),
            name: "eyes".to_string(),
        };
        add_agent_reaction(&way, reaction).await
    }

    async fn check(&self, write_id: &str) -> Vec<String> {
        check_one_write(&self.line(), &self.desk, &self.db, write_id).await
    }

    fn rows(&self) -> Vec<Row> {
        lock_or_recover(&self.db)
            .prepare(
                "SELECT thread_ts, after_ts, read_ts, message_ts, kind, emoji, name
                 FROM team_agent_writes ORDER BY created_at",
            )
            .expect("the table is there")
            .query_map([], |row| {
                Ok(Row {
                    thread_ts: row.get(0)?,
                    after_ts: row.get(1)?,
                    read_ts: row.get(2)?,
                    message_ts: row.get(3)?,
                    kind: row.get(4)?,
                    emoji: row.get(5)?,
                    name: row.get(6)?,
                })
            })
            .expect("the rows are there")
            .collect::<rusqlite::Result<_>>()
            .expect("the rows read")
    }

    fn row(&self, message_ts: Option<&str>) -> Row {
        Row {
            thread_ts: self.head.clone(),
            after_ts: self.newest.clone(),
            read_ts: NEVER_READ.to_string(),
            message_ts: message_ts.map(str::to_string),
            kind: "reply".to_string(),
            emoji: None,
            name: "Scout".to_string(),
        }
    }
}

fn open_write_of(answer: Result<AgentAnswer, SlackError>) -> String {
    let answer = answer.expect("no refusal");
    assert_eq!(
        answer.value,
        serde_json::json!({"status": "unconfirmed", "message": UNCONFIRMED})
    );
    answer.open_write.expect("a write to settle")
}

#[tokio::test]
async fn a_post_that_lands_is_kept_with_its_time_and_what_was_there_before() {
    let shop = Shop::open().await;
    let answer = shop.post().await.expect("sent");
    let ts = answer.value["ts"].as_str().expect("a time").to_string();
    assert_eq!(answer.open_write, None);
    assert_eq!(shop.rows(), vec![shop.row(Some(&ts))]);
    assert_eq!(shop.slack.posts()[0]["thread_ts"], shop.head.as_str());
}

#[tokio::test]
async fn an_agent_that_names_a_reply_posts_in_its_thread() {
    let shop = Shop::open().await;
    shop.post_to(&shop.newest).await.expect("sent");
    assert_eq!(shop.slack.posts()[0]["thread_ts"], shop.head.as_str());
    assert_eq!(shop.rows()[0].thread_ts, shop.head);
    assert_eq!(shop.rows()[0].after_ts, shop.newest);
}

#[tokio::test]
async fn a_post_slack_refuses_leaves_no_note_so_my_next_message_is_mine() {
    let shop = Shop::open().await;
    shop.slack
        .once("chat.postMessage", Trouble::Refuses("is_archived"));
    let error = shop.post().await.err().expect("refused");
    assert_eq!(error.kind(), "api");
    assert_eq!(shop.rows(), Vec::new());
}

#[tokio::test]
async fn a_post_whose_answer_got_lost_is_found_in_the_thread_and_sent_once() {
    let shop = Shop::open().await;
    shop.slack.once("chat.postMessage", Trouble::LosesTheAnswer);
    let answer = shop.post().await.expect("found");
    assert_eq!(answer.open_write, None);
    assert_eq!(shop.rows(), vec![shop.row(answer.value["ts"].as_str())]);
    assert_eq!(shop.slack.posts().len(), 1);
}

#[tokio::test]
async fn a_no_that_is_not_of_slack_is_looked_up_like_a_lost_answer() {
    let shop = Shop::open().await;
    shop.slack
        .once("chat.postMessage", Trouble::BlockedAfterItLanded);
    let answer = shop.post().await.expect("found");
    assert_eq!(answer.open_write, None);
    assert_eq!(shop.rows(), vec![shop.row(answer.value["ts"].as_str())]);

    shop.slack
        .once("reactions.add", Trouble::BlockedAfterItLanded);
    let answer = shop.react().await.expect("found");
    assert_eq!(answer.open_write, None);
    assert_eq!(shop.rows().len(), 2);
}

#[tokio::test]
async fn a_post_that_never_landed_is_dropped_and_my_message_after_it_is_mine() {
    let shop = Shop::open().await;
    shop.slack.once("chat.postMessage", Trouble::NeverGetsIt);
    let write_id = open_write_of(shop.post().await);
    assert_eq!(shop.rows(), vec![shop.row(None)]);

    shop.slack
        .reply("C1", &shop.head, &ago(-1_000), ME, "I will look myself");
    assert!(shop.check(&write_id).await.is_empty());
    assert_eq!(shop.rows(), vec![shop.row(None)]);

    shop.clock.pass(A_POST_MAY_STILL_LAND_MS);
    assert_eq!(shop.check(&write_id).await, vec!["C1"]);
    assert_eq!(shop.rows(), Vec::new());
}

#[tokio::test]
async fn a_post_that_lands_late_is_told_from_mine_by_its_words() {
    let shop = Shop::open().await;
    shop.slack.once("chat.postMessage", Trouble::NeverGetsIt);
    let write_id = open_write_of(shop.post().await);
    let (mine, late) = (ago(-1_000), ago(-2_000));
    shop.slack.reply("C1", &shop.head, &mine, ME, "my words");
    shop.slack.reply("C1", &shop.head, &late, ME, WORDS);

    assert_eq!(shop.check(&write_id).await, vec!["C1"]);
    assert_eq!(shop.rows(), vec![shop.row(Some(&late))]);
}

#[tokio::test]
async fn after_a_restart_a_post_of_the_app_is_the_agents_and_one_typed_in_slack_is_not() {
    let mut shop = Shop::open().await;
    shop.slack.once("chat.postMessage", Trouble::NeverGetsIt);
    let write_id = open_write_of(shop.post().await);
    shop.desk = SlackDesk::with_pace(Arc::new(Pace::with_clock(shop.clock.clone())));
    shop.slack
        .reply("C1", &shop.head, &ago(-500), ME, "typed in Slack");
    assert!(shop.check(&write_id).await.is_empty());

    let post = Post {
        channel: "C1",
        thread_ts: Some(&shop.head),
        text: WORDS,
        signature: None,
    };
    let landed = post_reply(&shop.line(), post).await.expect("sent").ts;
    assert_eq!(shop.check(&write_id).await, vec!["C1"]);
    assert_eq!(shop.rows(), vec![shop.row(Some(&landed))]);
}

#[tokio::test]
async fn before_i_post_in_that_thread_the_open_write_is_settled() {
    let shop = Shop::open().await;
    shop.slack.once("chat.postMessage", Trouble::NeverGetsIt);
    open_write_of(shop.post().await);
    shop.clock.pass(A_POST_MAY_STILL_LAND_MS);
    check_before_the_person(&shop.line(), &shop.desk, &shop.db, "C1", &shop.head).await;
    assert_eq!(shop.rows(), Vec::new());
}

#[tokio::test]
async fn before_i_post_the_open_write_of_someone_else_stays() {
    let shop = Shop::open().await;
    shop.slack.once("chat.postMessage", Trouble::NeverGetsIt);
    open_write_of(shop.post().await);
    shop.clock.pass(A_POST_MAY_STILL_LAND_MS);
    shop.slack.give_key("xoxp-robin", "UROBIN", false);
    let theirs = Line::of_test(&shop.slack.base, "xoxp-robin", Arc::clone(&shop.desk.pace));
    check_before_the_person(&theirs, &shop.desk, &shop.db, "C1", &shop.head).await;
    assert_eq!(shop.rows(), vec![shop.row(None)]);
}

#[tokio::test]
async fn a_write_is_not_dropped_when_slack_does_not_let_us_look() {
    let shop = Shop::open().await;
    shop.slack.once("chat.postMessage", Trouble::NeverGetsIt);
    let write_id = open_write_of(shop.post().await);
    shop.clock.pass(A_POST_MAY_STILL_LAND_MS);
    shop.slack
        .always("conversations.replies", Trouble::NeverGetsIt);
    assert!(shop.check(&write_id).await.is_empty());
    assert_eq!(shop.rows(), vec![shop.row(None)]);
}

#[tokio::test]
async fn nothing_is_posted_when_the_thread_cannot_be_read() {
    let shop = Shop::open().await;
    shop.slack
        .always("conversations.replies", Trouble::NeverGetsIt);
    assert!(shop.post().await.is_err());
    assert!(shop.react().await.is_err());
    assert_eq!(shop.rows(), Vec::new());
    let wrote =
        shop.slack.asked().into_iter().any(|asked| {
            asked.starts_with("chat.postMessage") || asked.starts_with("reactions.add")
        });
    assert!(!wrote);
}

#[tokio::test]
async fn nothing_is_posted_when_the_note_cannot_be_kept() {
    let shop = Shop::open().await;
    lock_or_recover(&shop.db)
        .execute_batch("DROP TABLE team_agent_writes")
        .expect("no table");
    assert_eq!(
        shop.post().await.err().map(|error| error.kind()),
        Some("not_noted")
    );
    assert_eq!(
        shop.react().await.err().map(|error| error.kind()),
        Some("not_noted")
    );
    assert!(shop.slack.posts().is_empty());
}

#[tokio::test]
async fn a_busy_slack_is_said_before_anything_is_noted() {
    let shop = Shop::open().await;
    while shop
        .desk
        .pace
        .take(MY_KEY, "chat.postMessage", Share::Person)
        .is_ok()
    {}
    let error = shop.post().await.err().expect("no room");
    assert_eq!(
        error.to_string(),
        "rate limited: Slack is busy, try again in 60 seconds"
    );
    assert_eq!(shop.rows(), Vec::new());
}

#[tokio::test]
async fn a_reaction_is_kept_dropped_and_found_like_a_reply() {
    let shop = Shop::open().await;
    let row = |message_ts: Option<&str>| Row {
        kind: "reaction".to_string(),
        emoji: Some("eyes".to_string()),
        ..shop.row(message_ts)
    };
    shop.slack.once("reactions.add", Trouble::NeverGetsIt);
    let write_id = open_write_of(shop.react().await);
    assert_eq!(shop.rows(), vec![row(None)]);
    shop.clock.pass(A_POST_MAY_STILL_LAND_MS);
    assert_eq!(shop.check(&write_id).await, vec!["C1"]);
    assert_eq!(shop.rows(), Vec::new());

    shop.slack.once("reactions.add", Trouble::LosesTheAnswer);
    let answer = shop.react().await.expect("found");
    assert_eq!(answer.open_write, None);
    assert_eq!(shop.rows(), vec![row(Some(&shop.newest))]);

    let error = shop.react().await.err().expect("it is there already");
    assert!(error.to_string().contains("already_reacted"));
    assert_eq!(shop.rows(), vec![row(Some(&shop.newest))]);
}
