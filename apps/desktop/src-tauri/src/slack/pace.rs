use std::collections::{HashMap, VecDeque};
use std::hash::{BuildHasher, RandomState};
use std::sync::{Arc, Mutex};

use super::clock::{Clock, MacClock};
use super::{Rights, SlackConnection};
use crate::util::lock_or_recover;

const WINDOW_MS: i64 = 60_000;
const CALLS_A_MINUTE: usize = 50;
const SLOW_CALLS_A_MINUTE: usize = 20;
const READER_LEAVES_ONE_IN: usize = 5;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Share {
    Person,
    Reader,
}

#[derive(Default)]
struct Lane {
    taken: VecDeque<i64>,
    closed_until: i64,
}

struct Known {
    person: SlackConnection,
    rights: Rights,
}

#[derive(Default)]
struct Lanes {
    seed_of_this_run: RandomState,
    known: HashMap<String, Known>,
    lanes: HashMap<(String, String), Lane>,
}

pub(crate) struct Pace {
    clock: Arc<dyn Clock>,
    lanes: Mutex<Lanes>,
}

fn calls_a_minute(method: &str, share: Share) -> usize {
    let most = match method {
        "reactions.remove" => SLOW_CALLS_A_MINUTE,
        _ => CALLS_A_MINUTE,
    };
    match share {
        Share::Person => most,
        Share::Reader => most - most / READER_LEAVES_ONE_IN,
    }
}

fn person_key(person: &SlackConnection) -> String {
    format!("{}:{}", person.team_id, person.user_id)
}

impl Lane {
    fn forget_old(&mut self, now: i64) {
        while self
            .taken
            .front()
            .is_some_and(|taken| *taken <= now - WINDOW_MS)
        {
            self.taken.pop_front();
        }
    }

    fn has_room(&mut self, most: usize, now: i64) -> bool {
        self.forget_old(now);
        now >= self.closed_until && self.taken.len() < most
    }

    fn take(&mut self, most: usize, now: i64) -> Result<(), u64> {
        self.forget_old(now);
        if now < self.closed_until {
            return Err((self.closed_until - now).unsigned_abs());
        }
        if self.taken.len() < most {
            self.taken.push_back(now);
            return Ok(());
        }
        let frees_at = self.taken[self.taken.len() - most] + WINDOW_MS;
        Err((frees_at - now).max(1).unsigned_abs())
    }

    fn join(&mut self, other: Lane) {
        self.taken.extend(other.taken);
        self.taken.make_contiguous().sort_unstable();
        self.closed_until = self.closed_until.max(other.closed_until);
    }
}

impl Lanes {
    fn token_key(&self, token: &str) -> String {
        format!("{:016x}", self.seed_of_this_run.hash_one(token))
    }

    fn lane(&mut self, token: &str, method: &str) -> &mut Lane {
        let token = self.token_key(token);
        let owner = self
            .known
            .get(&token)
            .map(|known| person_key(&known.person))
            .unwrap_or(token);
        self.lanes.entry((owner, method.to_string())).or_default()
    }
}

impl Default for Pace {
    fn default() -> Self {
        Self::with_clock(Arc::new(MacClock))
    }
}

impl Pace {
    pub(crate) fn with_clock(clock: Arc<dyn Clock>) -> Self {
        Self {
            clock,
            lanes: Mutex::default(),
        }
    }

    pub(crate) fn clock(&self) -> &Arc<dyn Clock> {
        &self.clock
    }

    pub(super) fn take(&self, token: &str, method: &str, share: Share) -> Result<(), u64> {
        lock_or_recover(&self.lanes)
            .lane(token, method)
            .take(calls_a_minute(method, share), self.clock.steady_ms())
    }

    pub(super) fn has_room(&self, token: &str, method: &str, share: Share) -> bool {
        lock_or_recover(&self.lanes)
            .lane(token, method)
            .has_room(calls_a_minute(method, share), self.clock.steady_ms())
    }

    pub(super) fn close(&self, token: &str, method: &str, ms: u64) {
        let until = self
            .clock
            .steady_ms()
            .saturating_add(i64::try_from(ms).unwrap_or(i64::MAX));
        let mut lanes = lock_or_recover(&self.lanes);
        let lane = lanes.lane(token, method);
        lane.closed_until = lane.closed_until.max(until);
    }

    pub(super) fn person_of(&self, token: &str) -> Option<SlackConnection> {
        let lanes = lock_or_recover(&self.lanes);
        lanes
            .known
            .get(&lanes.token_key(token))
            .map(|known| known.person.clone())
    }

    pub(super) fn mark_of(&self, token: &str) -> String {
        lock_or_recover(&self.lanes).token_key(token)
    }

    pub(super) fn rights_of(&self, token: &str) -> Rights {
        let lanes = lock_or_recover(&self.lanes);
        lanes
            .known
            .get(&lanes.token_key(token))
            .map(|known| known.rights)
            .unwrap_or_default()
    }

    pub(super) fn learn(&self, token: &str, person: &SlackConnection, rights: Rights) {
        let owner = person_key(person);
        let mut lanes = lock_or_recover(&self.lanes);
        let token = lanes.token_key(token);
        if let Some(known) = lanes.known.get_mut(&token) {
            known.rights = rights;
            return;
        }
        let alone: Vec<(String, String)> = lanes
            .lanes
            .keys()
            .filter(|(held_by, _)| *held_by == token)
            .cloned()
            .collect();
        for key in alone {
            let Some(lane) = lanes.lanes.remove(&key) else {
                continue;
            };
            lanes
                .lanes
                .entry((owner.clone(), key.1))
                .or_default()
                .join(lane);
        }
        let person = person.clone();
        lanes.known.insert(token, Known { person, rights });
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::slack::testing::StillClock;

    fn person(user_id: &str) -> SlackConnection {
        SlackConnection {
            team_id: "T1".to_string(),
            team_name: "Harborline".to_string(),
            user_id: user_id.to_string(),
            user_name: "robin".to_string(),
        }
    }

    fn pace() -> (Arc<StillClock>, Pace) {
        let clock = Arc::new(StillClock::default());
        (clock.clone(), Pace::with_clock(clock))
    }

    fn taken(pace: &Pace, token: &str, method: &str, share: Share) -> usize {
        (0..200)
            .take_while(|_| pace.take(token, method, share).is_ok())
            .count()
    }

    #[test]
    fn a_method_takes_fifty_a_minute_and_removing_a_reaction_twenty() {
        let (clock, pace) = pace();
        let history = "conversations.history";
        assert_eq!(taken(&pace, "a", history, Share::Person), 50);
        assert_eq!(taken(&pace, "a", "reactions.remove", Share::Person), 20);
        assert_eq!(pace.take("a", history, Share::Person), Err(60_000));
        clock.pass(60_000);
        assert_eq!(taken(&pace, "a", history, Share::Person), 50);
    }

    #[test]
    fn the_reader_leaves_room_for_the_person_and_for_agents() {
        let (_, pace) = pace();
        let replies = "conversations.replies";
        assert_eq!(taken(&pace, "a", replies, Share::Reader), 40);
        assert_eq!(taken(&pace, "a", replies, Share::Person), 10);
    }

    #[test]
    fn two_keys_of_one_person_share_one_pace_and_two_people_do_not() {
        let (_, pace) = pace();
        assert_eq!(taken(&pace, "a", "auth.test", Share::Reader), 40);
        pace.learn("a", &person("U1"), Rights::default());
        pace.learn("b", &person("U1"), Rights::default());
        pace.learn("c", &person("U2"), Rights::default());
        assert_eq!(taken(&pace, "b", "auth.test", Share::Person), 10);
        assert_eq!(taken(&pace, "c", "auth.test", Share::Person), 50);
    }

    #[test]
    fn a_wait_slack_asked_for_closes_only_that_method() {
        let (clock, pace) = pace();
        let history = "conversations.history";
        pace.close("a", history, 30_000);
        assert_eq!(pace.take("a", history, Share::Person), Err(30_000));
        assert_eq!(
            pace.take("a", "conversations.replies", Share::Person),
            Ok(())
        );
        clock.pass(30_000);
        assert_eq!(pace.take("a", history, Share::Person), Ok(()));
    }
}
