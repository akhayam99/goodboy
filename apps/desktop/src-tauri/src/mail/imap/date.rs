use chrono::DateTime;

const DAY_MS: i64 = 86_400_000;
const LAST_MS: i64 = 4_102_444_800_000;

pub(crate) fn internal_date_ms(value: &str) -> Option<i64> {
    DateTime::parse_from_str(value.trim(), "%d-%b-%Y %H:%M:%S %z")
        .ok()
        .map(|found| found.timestamp_millis())
}

pub(crate) fn search_date(since_ms: i64) -> String {
    let day_before = since_ms.saturating_sub(DAY_MS).clamp(0, LAST_MS);
    DateTime::from_timestamp_millis(day_before)
        .unwrap_or_default()
        .format("%-d-%b-%Y")
        .to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_server_date_becomes_milliseconds() {
        assert_eq!(
            internal_date_ms("25-Dec-2026 10:00:00 +0100"),
            internal_date_ms("25-Dec-2026 09:00:00 +0000")
        );
        assert_eq!(internal_date_ms(" 1-Jan-1970 00:00:01 +0000"), Some(1_000));
        assert_eq!(internal_date_ms("yesterday"), None);
    }

    #[test]
    fn the_search_asks_from_the_day_before_and_stays_in_range() {
        let noon = internal_date_ms("5-Mar-2026 12:00:00 +0000").unwrap();
        assert_eq!(search_date(noon), "4-Mar-2026");
        assert_eq!(search_date(i64::MIN), "1-Jan-1970");
        assert_eq!(search_date(i64::MAX), "1-Jan-2100");
    }
}
