use std::collections::HashMap;
use std::sync::{LazyLock, Mutex};

use super::parse::RawProcess;

const MIN_WINDOW_MS: u64 = 500;
const FORGET_AFTER_MS: u64 = 60_000;

#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct Reading {
    pub(crate) cpu_secs: f64,
    pub(crate) at_ms: u64,
}

type Key = (u32, Option<String>);

pub(crate) type Memory = HashMap<Key, Reading>;

static MEMORY: LazyLock<Mutex<Memory>> = LazyLock::new(|| Mutex::new(HashMap::new()));

pub(crate) fn instant_percent(previous: Option<Reading>, now: Reading) -> Option<f64> {
    let before = previous?;
    let window_ms = now.at_ms.checked_sub(before.at_ms)?;
    if window_ms < MIN_WINDOW_MS || now.cpu_secs < before.cpu_secs {
        return None;
    }
    Some((now.cpu_secs - before.cpu_secs) / (window_ms as f64 / 1000.0) * 100.0)
}

pub(crate) fn percents_with(
    memory: &mut Memory,
    rows: &[RawProcess],
    now_ms: u64,
) -> HashMap<u32, f64> {
    let mut percents = HashMap::new();
    for row in rows {
        let key = (row.pid, row.birth_id.clone());
        let now = Reading {
            cpu_secs: row.cpu_time_secs,
            at_ms: now_ms,
        };
        if let Some(percent) = instant_percent(memory.get(&key).copied(), now) {
            percents.insert(row.pid, percent);
        }
        memory.insert(key, now);
    }
    memory.retain(|_, reading| now_ms.saturating_sub(reading.at_ms) <= FORGET_AFTER_MS);
    percents
}

pub(crate) fn percents(rows: &[RawProcess], now_ms: u64) -> HashMap<u32, f64> {
    match MEMORY.lock() {
        Ok(mut memory) => percents_with(&mut memory, rows, now_ms),
        Err(_) => HashMap::new(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn row(pid: u32, birth: &str, cpu_time_secs: f64) -> RawProcess {
        RawProcess {
            pid,
            ppid: 1,
            pgid: pid,
            uid: 501,
            elapsed_secs: 7_200,
            born_secs: 0,
            birth_id: Some(birth.to_string()),
            cpu_percent: 0.1,
            cpu_time_secs,
            rss_kib: 0,
            name: "node".to_string(),
        }
    }

    #[test]
    fn the_first_reading_has_no_instant_value() {
        let mut memory = Memory::new();
        assert!(percents_with(&mut memory, &[row(7, "a", 10.0)], 1_000).is_empty());
    }

    #[test]
    fn two_readings_give_the_difference_over_the_window() {
        let mut memory = Memory::new();
        percents_with(&mut memory, &[row(7, "a", 10.0)], 1_000);
        let out = percents_with(&mut memory, &[row(7, "a", 14.5)], 6_000);
        assert!((out[&7] - 90.0).abs() < 1e-9);
    }

    #[test]
    fn a_hung_process_with_a_long_history_reads_zero_now() {
        let mut memory = Memory::new();
        percents_with(&mut memory, &[row(7, "a", 7_000.0)], 1_000);
        let out = percents_with(&mut memory, &[row(7, "a", 7_000.0)], 6_000);
        assert_eq!(out[&7], 0.0);
    }

    #[test]
    fn a_reused_pid_with_a_new_birth_starts_over() {
        let mut memory = Memory::new();
        percents_with(&mut memory, &[row(7, "a", 500.0)], 1_000);
        assert!(percents_with(&mut memory, &[row(7, "b", 1.0)], 6_000).is_empty());
    }

    #[test]
    fn a_window_that_is_too_short_or_a_clock_that_runs_back_gives_nothing() {
        let before = Reading {
            cpu_secs: 5.0,
            at_ms: 10_000,
        };
        let soon = Reading {
            cpu_secs: 5.2,
            at_ms: 10_100,
        };
        let earlier = Reading {
            cpu_secs: 6.0,
            at_ms: 9_000,
        };
        let lower = Reading {
            cpu_secs: 4.0,
            at_ms: 15_000,
        };
        assert_eq!(instant_percent(Some(before), soon), None);
        assert_eq!(instant_percent(Some(before), earlier), None);
        assert_eq!(instant_percent(Some(before), lower), None);
        assert_eq!(instant_percent(None, soon), None);
    }

    #[test]
    fn readings_not_seen_for_a_minute_are_forgotten() {
        let mut memory = Memory::new();
        percents_with(&mut memory, &[row(7, "a", 1.0)], 1_000);
        percents_with(&mut memory, &[row(8, "b", 1.0)], 100_000);
        assert_eq!(memory.len(), 1);
    }
}
