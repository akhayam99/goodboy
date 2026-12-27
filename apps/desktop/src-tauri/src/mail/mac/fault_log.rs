use std::collections::HashMap;
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};

use super::bridge::MacScript;
use super::talk::TalkFault;
use crate::util::lock_or_recover;

const SAY_AGAIN: Duration = Duration::from_secs(10 * 60);

static TOLD: LazyLock<Mutex<FaultLog>> = LazyLock::new(Mutex::default);

#[derive(Default)]
struct FaultLog {
    told: HashMap<(MacScript, TalkFault), Instant>,
}

impl FaultLog {
    fn line(&mut self, script: MacScript, fault: TalkFault, now: Instant) -> Option<String> {
        let is_known = self
            .told
            .get(&(script, fault))
            .is_some_and(|told| now.duration_since(*told) < SAY_AGAIN);
        if is_known {
            return None;
        }
        self.told.insert((script, fault), now);
        let reason = match fault {
            TalkFault::Mail(number) => format!("error {number}"),
            TalkFault::TimedOut => "no answer in time".to_string(),
            TalkFault::NotStarted => "the helper did not start".to_string(),
            TalkFault::NoAnswer => "no answer".to_string(),
            TalkFault::Absent => "no helper".to_string(),
        };
        Some(format!(
            "[mail] the {} script failed: {reason}",
            script.name()
        ))
    }
}

pub(super) fn tell(script: MacScript, fault: TalkFault) {
    let line = lock_or_recover(&TOLD).line(script, fault, Instant::now());
    if let Some(line) = line {
        log::warn!("{line}");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_failed_script_is_logged_with_its_name_and_number_and_not_every_time() {
        let mut log = FaultLog::default();
        let now = Instant::now();
        let gone = TalkFault::Mail(-1728);
        assert_eq!(
            log.line(MacScript::Newest, gone, now).as_deref(),
            Some("[mail] the newest script failed: error -1728")
        );
        assert_eq!(log.line(MacScript::Newest, gone, now), None);
        let other = TalkFault::Mail(-1712);
        assert!(log.line(MacScript::Newest, other, now).is_some());
        assert!(log.line(MacScript::Boxes, gone, now).is_some());
        assert_eq!(log.line(MacScript::Newest, gone, now), None);
        assert!(log.line(MacScript::Newest, gone, now + SAY_AGAIN).is_some());
    }
}
