use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;

use serde_json::Value;

use super::pace::{Pace, Share};
use super::{
    decode_slack_envelope, error_for_status, validate_connection, Rights, SlackCall,
    SlackConnection, SlackError, API_BASE,
};
use crate::integrations::http;

const SCOPES_HEADER: &str = "x-oauth-scopes";
const PATIENCE_MS: u64 = 10_000;
const UNSAID_WAIT_MS: u64 = 30_000;

pub(super) struct Answer {
    pub envelope: Value,
    pub scopes: Option<Vec<String>>,
}

pub(crate) struct Line {
    pub(super) base: String,
    pub(super) token: String,
    pace: Arc<Pace>,
    share: Share,
    patience_ms: Option<u64>,
    waited_ms: AtomicU64,
    is_needed: Option<Arc<AtomicBool>>,
}

fn method_of(call: &SlackCall) -> &str {
    let path = call.url.split('?').next().unwrap_or_default();
    path.rsplit('/').next().unwrap_or_default()
}

fn busy(wait_ms: u64) -> SlackError {
    SlackError::RateLimited(format!(
        "Slack is busy, try again in {} seconds",
        wait_ms.div_ceil(1_000).max(1)
    ))
}

fn scopes_of(header: &str) -> Vec<String> {
    header
        .split(',')
        .map(str::trim)
        .filter(|scope| !scope.is_empty())
        .map(str::to_string)
        .collect()
}

fn wait_of(retry_after: Option<&str>) -> u64 {
    retry_after
        .and_then(|value| value.trim().parse::<u64>().ok())
        .map_or(UNSAID_WAIT_MS, |seconds| seconds.saturating_mul(1_000))
}

impl Line {
    pub(crate) fn of_person(token: String, pace: Arc<Pace>) -> Self {
        Self {
            base: API_BASE.to_string(),
            token,
            pace,
            share: Share::Person,
            patience_ms: Some(PATIENCE_MS),
            waited_ms: AtomicU64::new(0),
            is_needed: None,
        }
    }

    pub(crate) fn of_reader(base: &str, token: String, pace: Arc<Pace>) -> Self {
        Self {
            base: base.to_string(),
            share: Share::Reader,
            patience_ms: None,
            ..Self::of_person(token, pace)
        }
    }

    pub(super) fn while_needed(self, is_needed: &Arc<AtomicBool>) -> Self {
        Self {
            is_needed: Some(Arc::clone(is_needed)),
            ..self
        }
    }

    fn check_need(&self) -> Result<(), SlackError> {
        match &self.is_needed {
            Some(is_needed) if !is_needed.load(Ordering::SeqCst) => Err(SlackError::Unneeded),
            _ => Ok(()),
        }
    }

    #[cfg(test)]
    pub(crate) fn of_test(base: &str, token: &str, pace: Arc<Pace>) -> Self {
        Self {
            base: base.to_string(),
            ..Self::of_person(token.to_string(), pace)
        }
    }

    pub(crate) fn pace(&self) -> &Arc<Pace> {
        &self.pace
    }

    pub(super) async fn take_place(&self, method: &str) -> Result<(), SlackError> {
        while let Err(wait_ms) = self.pace.take(&self.token, method, self.share) {
            let waited = self.waited_ms.fetch_add(wait_ms, Ordering::Relaxed);
            let is_too_long = self
                .patience_ms
                .is_some_and(|patience| waited.saturating_add(wait_ms) > patience);
            if is_too_long {
                self.waited_ms.fetch_sub(wait_ms, Ordering::Relaxed);
                return Err(busy(wait_ms));
            }
            self.pace.clock().rest(wait_ms).await;
            self.check_need()?;
        }
        Ok(())
    }

    pub(super) async fn answer(&self, call: &SlackCall) -> Result<Answer, SlackError> {
        self.check_need()?;
        let mut request = http::client()
            .request(call.method.clone(), &call.url)
            .bearer_auth(&self.token)
            .header("Accept", "application/json");
        if let Some(payload) = &call.body {
            request = request.json(payload);
        }
        let res = request.send().await?;
        let status = res.status().as_u16();
        let header = |name: &str| {
            res.headers()
                .get(name)
                .and_then(|value| value.to_str().ok())
                .map(str::to_string)
        };
        let retry_after = header("Retry-After");
        let scopes = header(SCOPES_HEADER).as_deref().map(scopes_of);
        let body = res.text().await?;
        let answer = match error_for_status(status, retry_after.as_deref(), &body) {
            Some(error) => Err(error),
            None => serde_json::from_str(&body)
                .map_err(|error| SlackError::InvalidShape(error.to_string()))
                .and_then(|envelope: Value| {
                    decode_slack_envelope(&envelope).map(|()| Answer { envelope, scopes })
                }),
        };
        if matches!(answer, Err(SlackError::RateLimited(_))) {
            self.pace.close(
                &self.token,
                method_of(call),
                wait_of(retry_after.as_deref()),
            );
        }
        answer
    }

    async fn ask(&self, call: &SlackCall) -> Result<Value, SlackError> {
        self.answer(call).await.map(|answer| answer.envelope)
    }

    pub(super) async fn send(&self, call: SlackCall) -> Result<Value, SlackError> {
        self.take_place(method_of(&call)).await?;
        let answer = self.ask(&call).await;
        let is_asked_again = call.method == reqwest::Method::GET
            && matches!(answer, Err(SlackError::RateLimited(_)));
        if !is_asked_again {
            return answer;
        }
        match self.take_place(method_of(&call)).await {
            Ok(()) => self.ask(&call).await,
            Err(SlackError::Unneeded) => Err(SlackError::Unneeded),
            Err(_) => answer,
        }
    }

    pub(super) async fn send_from_its_place(&self, call: SlackCall) -> Result<Value, SlackError> {
        self.ask(&call).await
    }

    pub(crate) async fn person(&self) -> Result<SlackConnection, SlackError> {
        if let Some(person) = self.pace.person_of(&self.token) {
            return Ok(person);
        }
        validate_connection(self).await
    }

    pub(super) fn rights(&self) -> Rights {
        self.pace.rights_of(&self.token)
    }

    pub(super) fn has_room_for(&self, method: &str) -> bool {
        self.pace.has_room(&self.token, method, self.share)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::integrations::http::test_support::{http_response, serve_sequence};
    use crate::slack::clock::Clock;
    use crate::slack::testing::StillClock;
    use crate::slack::{slack_call, SlackCallSpec};

    fn limited(seconds: &str) -> String {
        http_response("429 Too Many Requests", &[("Retry-After", seconds)], "")
    }

    fn fine() -> String {
        http_response("200 OK", &[], r#"{"ok":true,"messages":[]}"#)
    }

    fn read_of(line: &Line) -> SlackCall {
        slack_call(
            &line.base,
            &SlackCallSpec::Replies {
                channel: "C1",
                thread_ts: "1.0",
                cursor: None,
            },
        )
    }

    fn still_pace() -> (Arc<StillClock>, Arc<Pace>) {
        let clock = Arc::new(StillClock::default());
        (clock.clone(), Arc::new(Pace::with_clock(clock)))
    }

    #[tokio::test]
    async fn a_read_waits_what_slack_says_and_asks_once_more() {
        let (clock, pace) = still_pace();
        let (base, requests) = serve_sequence(vec![limited("7"), fine()]).await;
        let line = Line::of_test(&base, "xoxp-mock", pace);

        line.send(read_of(&line)).await.expect("the second answer");

        assert_eq!(clock.steady_ms(), 7_000);
        assert_eq!(requests.await.expect("asked").len(), 2);
    }

    #[tokio::test]
    async fn an_agent_never_waits_more_than_ten_seconds_in_all() {
        let (clock, pace) = still_pace();
        let (base, _requests) = serve_sequence(vec![limited("7"), limited("7")]).await;
        let line = Line::of_test(&base, "xoxp-mock", pace);

        let first = line.send(read_of(&line)).await.expect_err("limited twice");
        let second = line.send(read_of(&line)).await.expect_err("no time left");

        assert_eq!(first.kind(), "rate_limited");
        assert_eq!(
            second.to_string(),
            "rate limited: Slack is busy, try again in 7 seconds"
        );
        assert_eq!(clock.steady_ms(), 7_000);
    }

    #[tokio::test]
    async fn the_reader_waits_as_long_as_slack_says() {
        let (clock, pace) = still_pace();
        let (base, _requests) = serve_sequence(vec![limited("240"), fine()]).await;
        let line = Line::of_reader(&base, "xoxp-mock".to_string(), pace);

        line.send(read_of(&line)).await.expect("read in the end");

        assert_eq!(clock.steady_ms(), 240_000);
    }

    #[tokio::test]
    async fn a_write_that_slack_limits_is_not_sent_again() {
        let (_, pace) = still_pace();
        let (base, requests) = serve_sequence(vec![limited("1")]).await;
        let line = Line::of_test(&base, "xoxp-mock", pace);
        let call = slack_call(
            &base,
            &SlackCallSpec::AddReaction {
                channel: "C1",
                message_ts: "1.0",
                name: "eyes",
            },
        );

        assert_eq!(
            line.send(call).await.expect_err("limited").kind(),
            "rate_limited"
        );
        assert_eq!(requests.await.expect("asked").len(), 1);
    }
}
