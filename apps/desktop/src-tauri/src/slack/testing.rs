use std::collections::{HashMap, HashSet, VecDeque};
use std::sync::atomic::{AtomicI64, Ordering};
use std::sync::{Arc, Mutex};

use serde_json::{json, Value};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;

use super::clock::{Clock, Rest};
use super::line::Line;
use super::pace::Pace;
use crate::integrations::http::test_support::http_response;
use crate::util::lock_or_recover;

pub(crate) const START_WALL_MS: i64 = 1_700_000_000_000;
pub(crate) const ME: &str = "UME";
pub(crate) const TEAM: &str = "T1";
pub(crate) const MY_KEY: &str = "xoxp-mock";
pub(crate) const EVERY_SCOPE: &str = "channels:read,channels:history,users:read,chat:write,\
    reactions:write,groups:read,groups:history,im:read,im:history,mpim:read,mpim:history,\
    usergroups:read";

#[derive(Default)]
pub(crate) struct StillClock {
    now: AtomicI64,
}

impl StillClock {
    pub(crate) fn pass(&self, ms: i64) {
        self.now.fetch_add(ms, Ordering::SeqCst);
    }
}

impl Clock for StillClock {
    fn steady_ms(&self) -> i64 {
        self.now.load(Ordering::SeqCst)
    }

    fn wall_ms(&self) -> i64 {
        START_WALL_MS + self.steady_ms()
    }

    fn rest(&self, ms: u64) -> Rest<'_> {
        let until = self.steady_ms() + i64::try_from(ms).expect("a short rest");
        Box::pin(async move {
            self.now.fetch_max(until, Ordering::SeqCst);
            tokio::task::yield_now().await;
        })
    }
}

pub(crate) fn still_line(base: &str) -> Line {
    let pace = Pace::with_clock(Arc::new(StillClock::default()));
    Line::of_test(base, MY_KEY, Arc::new(pace))
}

pub(crate) fn ago(ms: i64) -> String {
    let at = START_WALL_MS - ms;
    format!("{}.{:03}000", at / 1_000, at % 1_000)
}

#[derive(Clone)]
struct Said {
    ts: String,
    thread_ts: String,
    user: String,
    bot_id: Option<String>,
    text: String,
    reactions: Vec<(String, String)>,
}

#[derive(Clone)]
struct Channel {
    name: String,
    is_private: Option<bool>,
    last_read: String,
    is_joined: bool,
    with: Option<String>,
    is_group: bool,
    created_ms: i64,
}

impl Channel {
    fn open(name: String) -> Self {
        Self {
            name,
            is_private: Some(false),
            last_read: ago(0),
            is_joined: true,
            with: None,
            is_group: false,
            created_ms: START_WALL_MS - 100 * 24 * 60 * 60 * 1_000,
        }
    }

    fn type_name(&self) -> &'static str {
        if self.with.is_some() {
            return "im";
        }
        if self.is_group {
            return "mpim";
        }
        match self.is_private {
            Some(false) => "public_channel",
            _ => "private_channel",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Trouble {
    Refuses(&'static str),
    LosesTheAnswer,
    NeverGetsIt,
    BlockedAfterItLanded,
}

struct Desk {
    people: HashMap<String, (String, String, bool)>,
    robots: HashSet<String>,
    order: Vec<String>,
    channels: HashMap<String, Channel>,
    said: HashMap<String, Vec<Said>>,
    lasting: HashMap<String, Trouble>,
    once: HashMap<String, VecDeque<Trouble>>,
    asked: Vec<String>,
    posted: u32,
    posts: Vec<Value>,
    scopes: String,
    user_groups: Vec<Value>,
}

#[derive(Clone)]
pub(crate) struct FakeSlack {
    pub base: String,
    desk: Arc<Mutex<Desk>>,
}

struct Asked {
    method: String,
    fields: HashMap<String, String>,
    token: String,
    body: Value,
}

impl Asked {
    fn field(&self, name: &str) -> String {
        self.fields.get(name).cloned().unwrap_or_default()
    }

    fn names(&self) -> [String; 3] {
        let channel = self.field("channel");
        let ts = [self.field("ts"), self.field("timestamp")].concat();
        [
            self.method.clone(),
            format!("{} {channel}", self.method),
            format!("{} {channel} {ts}", self.method),
        ]
    }
}

fn reaction_list(said: &Said) -> Value {
    let mut names: Vec<&String> = said.reactions.iter().map(|(name, _)| name).collect();
    names.dedup();
    names
        .into_iter()
        .map(|name| {
            let users: Vec<&String> = said
                .reactions
                .iter()
                .filter(|(held, _)| held == name)
                .map(|(_, user)| user)
                .collect();
            json!({"name": name, "count": users.len(), "users": users})
        })
        .collect()
}

impl Desk {
    fn message(&self, channel: &str, said: &Said) -> Value {
        let replies: Vec<&Said> = self
            .said
            .get(channel)
            .into_iter()
            .flatten()
            .filter(|other| other.thread_ts == said.ts && other.ts != said.ts)
            .collect();
        let mut message = json!({
            "ts": said.ts, "text": said.text, "reactions": reaction_list(said)
        });
        if !said.user.is_empty() {
            message["user"] = json!(said.user);
        }
        if let Some(bot_id) = &said.bot_id {
            message["bot_id"] = json!(bot_id);
        }
        if said.thread_ts != said.ts || !replies.is_empty() {
            message["thread_ts"] = json!(said.thread_ts);
        }
        if let Some(latest) = replies.iter().map(|reply| &reply.ts).max() {
            message["reply_count"] = json!(replies.len());
            message["latest_reply"] = json!(latest);
        }
        message
    }

    fn history(&self, asked: &Asked) -> Value {
        let channel = asked.field("channel");
        let mut heads: Vec<&Said> = self
            .said
            .get(&channel)
            .into_iter()
            .flatten()
            .filter(|said| said.ts == said.thread_ts)
            .collect();
        heads.sort_by(|left, right| right.ts.cmp(&left.ts));
        let skipped: usize = asked.field("cursor").parse().unwrap_or(0);
        let limit: usize = asked.field("limit").parse().expect("a limit");
        let messages: Vec<Value> = heads
            .iter()
            .skip(skipped)
            .take(limit)
            .map(|said| self.message(&channel, said))
            .collect();
        let next = match heads.len() > skipped + limit {
            true => (skipped + limit).to_string(),
            false => String::new(),
        };
        json!({"ok": true, "messages": messages, "response_metadata": {"next_cursor": next}})
    }

    fn replies(&self, asked: &Asked) -> Value {
        let channel = asked.field("channel");
        let ts = asked.field("ts");
        let mut said: Vec<&Said> = self
            .said
            .get(&channel)
            .into_iter()
            .flatten()
            .filter(|said| said.thread_ts == ts || said.ts == ts)
            .collect();
        said.sort_by(|left, right| left.ts.cmp(&right.ts));
        if said.is_empty() {
            return json!({"ok": false, "error": "thread_not_found"});
        }
        let messages: Vec<Value> = said
            .into_iter()
            .map(|said| self.message(&channel, said))
            .collect();
        json!({"ok": true, "messages": messages})
    }

    fn channel(&self, id: &str) -> Value {
        let Some(channel) = self.channels.get(id) else {
            return json!({"ok": false, "error": "channel_not_found"});
        };
        let mut raw = json!({
            "id": id, "name": channel.name, "last_read": channel.last_read
        });
        if let Some(is_private) = channel.is_private {
            raw["is_private"] = json!(is_private);
        }
        if channel.is_group {
            raw["is_mpim"] = json!(true);
        }
        if let Some(with) = &channel.with {
            raw = json!({
                "id": id, "is_im": true, "user": with, "last_read": channel.last_read
            });
        }
        raw["created"] = json!(channel.created_ms / 1_000);
        json!({"ok": true, "channel": raw})
    }

    fn joined(&self, asked: &Asked) -> Value {
        let types = asked.field("types");
        let channels: Vec<Value> = self
            .order
            .iter()
            .filter(|id| {
                let channel = &self.channels[*id];
                channel.is_joined && types.split(',').any(|kind| kind == channel.type_name())
            })
            .map(|id| self.channel(id)["channel"].clone())
            .collect();
        json!({"ok": true, "channels": channels})
    }

    fn members(&self) -> Value {
        let mut ids: Vec<&String> = self
            .said
            .values()
            .flatten()
            .map(|said| &said.user)
            .collect();
        ids.sort();
        ids.dedup();
        let members: Vec<Value> = ids
            .into_iter()
            .filter(|id| !id.is_empty())
            .map(|id| json!({"id": id, "name": id, "is_bot": self.robots.contains(id)}))
            .collect();
        json!({"ok": true, "members": members})
    }

    fn me(&self, asked: &Asked) -> Value {
        let Some((team_id, user_id, is_robot)) = self.people.get(&asked.token) else {
            return json!({"ok": false, "error": "invalid_auth"});
        };
        let mut me = json!({"ok": true, "team_id": team_id, "user_id": user_id});
        if *is_robot {
            me["bot_id"] = json!("B1");
        }
        me
    }

    fn post(&mut self, asked: &Asked) -> Value {
        self.posted += 1;
        self.posts.push(asked.body.clone());
        let user = self.people[&asked.token].1.clone();
        let ts = format!("{}.{:06}", START_WALL_MS / 1_000 + 1, self.posted);
        let said = Said {
            ts: ts.clone(),
            thread_ts: asked.field("thread_ts"),
            user: user.clone(),
            bot_id: Some("B1".to_string()),
            text: asked.field("text"),
            reactions: Vec::new(),
        };
        let message = self.message(&asked.field("channel"), &said);
        self.said
            .entry(asked.field("channel"))
            .or_default()
            .push(said);
        json!({"ok": true, "ts": ts, "message": message})
    }

    fn react(&mut self, asked: &Asked) -> Value {
        let user = self.people[&asked.token].1.clone();
        let reaction = (asked.field("name"), user);
        let found = self
            .said
            .get_mut(&asked.field("channel"))
            .into_iter()
            .flatten()
            .find(|said| said.ts == asked.field("timestamp"));
        let Some(said) = found else {
            return json!({"ok": false, "error": "message_not_found"});
        };
        if said.reactions.contains(&reaction) {
            return json!({"ok": false, "error": "already_reacted"});
        }
        said.reactions.push(reaction);
        json!({"ok": true})
    }

    fn answer(&mut self, asked: &Asked) -> Value {
        match asked.method.as_str() {
            "auth.test" => self.me(asked),
            "users.conversations" => self.joined(asked),
            "users.list" => self.members(),
            "usergroups.list" => json!({"ok": true, "usergroups": self.user_groups}),
            "conversations.info" => self.channel(&asked.field("channel")),
            "conversations.history" => self.history(asked),
            "conversations.replies" => self.replies(asked),
            "chat.getPermalink" => {
                json!({"ok": true, "permalink": "https://slack.com/archives/C1/p1"})
            }
            "chat.postMessage" => self.post(asked),
            "reactions.add" => self.react(asked),
            other => panic!("the fake Slack does not know {other}"),
        }
    }

    fn trouble_of(&mut self, asked: &Asked) -> Option<Trouble> {
        asked.names().iter().find_map(|name| {
            self.once
                .get_mut(name)
                .and_then(VecDeque::pop_front)
                .or_else(|| self.lasting.get(name).copied())
        })
    }

    fn respond(&mut self, asked: &Asked) -> Option<(&'static str, String)> {
        let name = asked.names()[2].trim_end().to_string();
        self.asked.push(name);
        match self.trouble_of(asked) {
            Some(Trouble::Refuses(error)) => {
                Some(("200 OK", json!({"ok": false, "error": error}).to_string()))
            }
            Some(Trouble::NeverGetsIt) => None,
            Some(Trouble::LosesTheAnswer) => {
                self.answer(asked);
                None
            }
            Some(Trouble::BlockedAfterItLanded) => {
                self.answer(asked);
                Some(("403 Forbidden", "<html>not allowed</html>".to_string()))
            }
            None => Some(("200 OK", self.answer(asked).to_string())),
        }
    }
}

fn plain(value: &str) -> String {
    value
        .replace("%2E", ".")
        .replace("%20", " ")
        .replace("%3A", ":")
        .replace("%2C", ",")
}

fn asked_of(request: &str) -> Asked {
    let (head, body) = request.split_once("\r\n\r\n").unwrap_or((request, ""));
    let target = head.split(' ').nth(1).unwrap_or_default();
    let (path, query) = target.split_once('?').unwrap_or((target, ""));
    let token = head
        .lines()
        .find_map(|line| {
            let (name, value) = line.split_once(": Bearer ")?;
            name.eq_ignore_ascii_case("authorization")
                .then(|| value.to_string())
        })
        .unwrap_or_default();
    let body: Value = serde_json::from_str(body).unwrap_or_default();
    let mut fields: HashMap<String, String> = query
        .split('&')
        .filter_map(|pair| pair.split_once('='))
        .map(|(name, value)| (name.to_string(), plain(value)))
        .collect();
    for (name, value) in body.as_object().into_iter().flatten() {
        fields.insert(name.clone(), value.as_str().unwrap_or_default().to_string());
    }
    Asked {
        method: path.trim_start_matches('/').to_string(),
        fields,
        token,
        body,
    }
}

fn is_whole(request: &str) -> bool {
    let Some((head, body)) = request.split_once("\r\n\r\n") else {
        return false;
    };
    let length = head
        .lines()
        .find_map(|line| {
            let (name, value) = line.split_once(": ")?;
            name.eq_ignore_ascii_case("content-length")
                .then(|| value.parse::<usize>().ok())?
        })
        .unwrap_or(0);
    body.len() >= length
}

async fn serve(mut socket: TcpStream, desk: Arc<Mutex<Desk>>) {
    let mut bytes: Vec<u8> = Vec::new();
    let mut chunk = [0u8; 8192];
    while !is_whole(&String::from_utf8_lossy(&bytes)) {
        match socket.read(&mut chunk).await {
            Ok(read) if read > 0 => bytes.extend_from_slice(&chunk[..read]),
            _ => return,
        }
    }
    let asked = asked_of(&String::from_utf8_lossy(&bytes));
    let (answer, scopes) = {
        let mut desk = lock_or_recover(&desk);
        (desk.respond(&asked), desk.scopes.clone())
    };
    if let Some((status, answer)) = answer {
        let headers = [("x-oauth-scopes", scopes.as_str())];
        let response = http_response(status, &headers, &answer);
        let _ = socket.write_all(response.as_bytes()).await;
    }
    let _ = socket.shutdown().await;
}

impl FakeSlack {
    pub(crate) async fn open() -> Self {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0")
            .await
            .expect("bind a local listener");
        let base = format!("http://{}", listener.local_addr().expect("local addr"));
        let mine = (TEAM.to_string(), ME.to_string(), false);
        let desk = Arc::new(Mutex::new(Desk {
            people: HashMap::from([(MY_KEY.to_string(), mine)]),
            robots: HashSet::new(),
            order: Vec::new(),
            channels: HashMap::new(),
            said: HashMap::new(),
            lasting: HashMap::new(),
            once: HashMap::new(),
            asked: Vec::new(),
            posted: 0,
            posts: Vec::new(),
            scopes: String::new(),
            user_groups: Vec::new(),
        }));
        let served = Arc::clone(&desk);
        tokio::spawn(async move {
            while let Ok((socket, _)) = listener.accept().await {
                tokio::spawn(serve(socket, Arc::clone(&served)));
            }
        });
        Self { base, desk }
    }

    fn at_desk<T>(&self, change: impl FnOnce(&mut Desk) -> T) -> T {
        change(&mut lock_or_recover(&self.desk))
    }

    pub(crate) fn give_key(&self, token: &str, user_id: &str, is_robot: bool) {
        let person = (TEAM.to_string(), user_id.to_string(), is_robot);
        self.at_desk(|desk| desk.people.insert(token.to_string(), person));
    }

    pub(crate) fn robot(&self, user_id: &str) {
        self.at_desk(|desk| desk.robots.insert(user_id.to_string()));
    }

    pub(crate) fn channel(&self, id: &str, name: &str, is_private: Option<bool>) {
        let channel = Channel {
            name: name.to_string(),
            is_private,
            ..Channel::open(String::new())
        };
        self.put(id, channel);
    }

    fn put(&self, id: &str, channel: Channel) {
        self.at_desk(|desk| {
            if desk.channels.insert(id.to_string(), channel).is_none() {
                desk.order.push(id.to_string());
            }
        });
    }

    pub(crate) fn group(&self, id: &str) {
        self.put(
            id,
            Channel {
                is_private: Some(true),
                is_group: true,
                ..Channel::open("mpdm-U1--UME--U2-1".to_string())
            },
        );
    }

    pub(crate) fn talk(&self, id: &str, with: &str, created_ms: i64) {
        self.put(
            id,
            Channel {
                with: Some(with.to_string()),
                created_ms,
                ..Channel::open(String::new())
            },
        );
    }

    pub(crate) fn read_up_to(&self, id: &str, ts: &str) {
        self.at_desk(|desk| {
            if let Some(channel) = desk.channels.get_mut(id) {
                channel.last_read = ts.to_string();
            }
        });
    }

    pub(crate) fn grant(&self, scopes: &str) {
        self.at_desk(|desk| desk.scopes = scopes.to_string());
    }

    pub(crate) fn user_group(&self, id: &str, users: &[&str]) {
        let group = json!({"id": id, "handle": "payments", "users": users});
        self.at_desk(|desk| desk.user_groups.push(group));
    }

    pub(crate) fn public(&self, id: &str) {
        self.channel(id, &format!("name-{id}"), Some(false));
    }

    pub(crate) fn leave(&self, id: &str) {
        self.at_desk(|desk| {
            if let Some(channel) = desk.channels.get_mut(id) {
                channel.is_joined = false;
            }
        });
    }

    pub(crate) fn say(&self, channel: &str, ts: &str, user: &str, text: &str) {
        self.reply(channel, ts, ts, user, text);
    }

    pub(crate) fn reply(&self, channel: &str, thread_ts: &str, ts: &str, user: &str, text: &str) {
        let said = Said {
            ts: ts.to_string(),
            thread_ts: thread_ts.to_string(),
            user: user.to_string(),
            bot_id: None,
            text: text.to_string(),
            reactions: Vec::new(),
        };
        self.at_desk(|desk| desk.said.entry(channel.to_string()).or_default().push(said));
    }

    pub(crate) fn react(&self, channel: &str, ts: &str, name: &str, user: &str) {
        self.at_desk(|desk| {
            desk.said
                .get_mut(channel)
                .into_iter()
                .flatten()
                .filter(|said| said.ts == ts)
                .for_each(|said| said.reactions.push((name.to_string(), user.to_string())));
        });
    }

    pub(crate) fn always(&self, name: &str, trouble: Trouble) {
        self.at_desk(|desk| desk.lasting.insert(name.to_string(), trouble));
    }

    pub(crate) fn no_more(&self, name: &str) {
        self.at_desk(|desk| desk.lasting.remove(name));
    }

    pub(crate) fn once(&self, name: &str, trouble: Trouble) {
        self.at_desk(|desk| {
            desk.once
                .entry(name.to_string())
                .or_default()
                .push_back(trouble);
        });
    }

    pub(crate) fn asked(&self) -> Vec<String> {
        self.at_desk(|desk| std::mem::take(&mut desk.asked))
    }

    pub(crate) fn posts(&self) -> Vec<Value> {
        self.at_desk(|desk| desk.posts.clone())
    }
}
