use rusqlite::{params, Connection, OptionalExtension};

use super::standing::{classify_spend, SpendClock, Standing, SESSION_WARN_PCT};
use super::{provider_spend_between, session_spend, BudgetAlert};
use crate::db::DbError;

struct OpenAlert {
    id: String,
    kind: String,
    provider: Option<String>,
    session_id: Option<String>,
    created_ms: i64,
}

struct Reading {
    spent_usd: f64,
    cap_usd: f64,
    warn_pct: f64,
    is_warn_only: bool,
}

fn open_alerts(conn: &Connection) -> Result<Vec<OpenAlert>, rusqlite::Error> {
    conn.prepare(
        "SELECT id, kind, provider, session_id, created_at
         FROM budget_alerts
         WHERE dismissed_at IS NULL
         ORDER BY created_at, id",
    )?
    .query_map([], |row| {
        Ok(OpenAlert {
            id: row.get(0)?,
            kind: row.get(1)?,
            provider: row.get(2)?,
            session_id: row.get(3)?,
            created_ms: row.get(4)?,
        })
    })?
    .collect()
}

fn provider_reading(
    conn: &Connection,
    provider: &str,
    created_ms: i64,
    clock: SpendClock,
) -> Result<Option<Reading>, DbError> {
    let (start_ms, end_ms) = clock.month_window_ms();
    if created_ms < start_ms {
        return Ok(None);
    }
    let rule: Option<(f64, f64)> = conn
        .query_row(
            "SELECT cap_usd, alert_threshold_pct FROM budget_rules
             WHERE provider = ?1 AND period = 'monthly' LIMIT 1",
            params![provider],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .optional()?;
    let Some((cap_usd, warn_pct)) = rule else {
        return Ok(None);
    };
    Ok(Some(Reading {
        spent_usd: provider_spend_between(conn, provider, start_ms, end_ms)?,
        cap_usd,
        warn_pct,
        is_warn_only: false,
    }))
}

fn session_reading(conn: &Connection, session_id: &str) -> Result<Option<Reading>, DbError> {
    let budget: Option<(f64, String)> = conn
        .query_row(
            "SELECT b.soft_cap_usd, b.on_exceed
             FROM session_budgets b
             JOIN sessions s ON s.id = b.session_id
             WHERE b.session_id = ?1 AND s.deleted_at IS NULL AND s.archived_at IS NULL",
            params![session_id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .optional()?;
    let Some((cap_usd, on_exceed)) = budget else {
        return Ok(None);
    };
    Ok(Some(Reading {
        spent_usd: session_spend(conn, session_id)?,
        cap_usd,
        warn_pct: SESSION_WARN_PCT,
        is_warn_only: on_exceed == "warn",
    }))
}

fn kind_of(reading: &Reading, is_session: bool) -> Option<&'static str> {
    match (
        classify_spend(reading.spent_usd, reading.cap_usd, reading.warn_pct),
        is_session,
    ) {
        (Standing::Over, true) => Some("session-exceeded"),
        (Standing::Near, true) => Some("session-threshold"),
        (Standing::Over, false) => Some("provider-exceeded"),
        (Standing::Near, false) => Some("provider-threshold"),
        (Standing::Clear, _) => None,
    }
}

pub(super) fn standing_alerts_at(
    conn: &Connection,
    clock: SpendClock,
) -> Result<Vec<BudgetAlert>, DbError> {
    let mut standing = Vec::new();
    for alert in open_alerts(conn)? {
        let reading = match (&alert.session_id, &alert.provider) {
            (Some(session_id), _) => session_reading(conn, session_id)?,
            (None, Some(provider)) => provider_reading(conn, provider, alert.created_ms, clock)?,
            (None, None) => None,
        };
        let Some(reading) = reading else {
            continue;
        };
        if kind_of(&reading, alert.session_id.is_some()) != Some(alert.kind.as_str()) {
            continue;
        }
        standing.push(BudgetAlert {
            id: alert.id,
            kind: alert.kind,
            provider: alert.provider,
            session_id: alert.session_id,
            current_usd: reading.spent_usd,
            cap_usd: reading.cap_usd,
            created_at: crate::util::ms_to_iso(alert.created_ms),
            dismissed_at: None,
            is_warn_only: reading.is_warn_only,
        });
    }
    Ok(standing)
}

#[cfg(test)]
mod tests;
