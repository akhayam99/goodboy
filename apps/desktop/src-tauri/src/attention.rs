use rusqlite::Connection;
use serde::Serialize;
use tauri::State;

use crate::db::Db;
use crate::workflows::PhaseError;

#[derive(Clone, Copy, PartialEq, Eq)]
enum Kind {
    Error,
    HumanInput,
    Other,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Tone {
    Danger,
    Warning,
}

struct Reason {
    code: &'static str,
    tone: Tone,
    kind: Kind,
}

include!(concat!(env!("OUT_DIR"), "/attention_reasons.rs"));

const _: () = assert!(REASONS.len() == 5);

const IS_SETTLED_SQL: &str = "
      EXISTS (
        SELECT 1 FROM session_worktrees m
        WHERE m.session_id = s.id AND TRIM(m.branch) <> ''
      )
      AND NOT EXISTS (
        SELECT 1 FROM session_worktrees m
        WHERE m.session_id = s.id AND TRIM(m.branch) <> ''
          AND (
            NOT EXISTS (
              SELECT 1 FROM mount_pr_links l
              WHERE l.mount_id = m.id AND l.state IN ('merged', 'closed')
            )
            OR EXISTS (
              SELECT 1 FROM mount_pr_links l
              WHERE l.mount_id = m.id AND l.state NOT IN ('merged', 'closed')
            )
          )
      )";

const LIVE_THREAD_SQL: &str = "
      (t.pr_number IS NULL OR t.origin_kind = 'diff_comment'
        OR NOT EXISTS (
          SELECT 1 FROM session_worktrees lm
          JOIN mount_pr_links ll ON ll.mount_id = lm.id
          WHERE lm.session_id = t.session_id AND TRIM(lm.branch) <> ''
            AND ll.pr_number = t.pr_number
            AND (t.project_id IS NULL OR lm.project_id = t.project_id)
        )
        OR EXISTS (
          SELECT 1 FROM session_worktrees lm
          JOIN mount_pr_links ll ON ll.mount_id = lm.id
          WHERE lm.session_id = t.session_id AND lm.is_attached = 1 AND TRIM(lm.branch) <> ''
            AND ll.pr_number = t.pr_number
            AND (t.project_id IS NULL OR lm.project_id = t.project_id)
            AND ll.state NOT IN ('merged', 'closed')
        ))";

fn is_settled_sql() -> String {
    format!(
        "{IS_SETTLED_SQL}
      AND NOT EXISTS (
        SELECT 1 FROM resolve_threads t
        WHERE t.session_id = s.id AND t.state IN ('needs_answer', 'failed')
          AND {LIVE_THREAD_SQL}
      )"
    )
}

const SETTLED_AT_SQL: &str = "
      (SELECT CASE WHEN COUNT(*) > 0 AND COUNT(*) = COUNT(l.merged_at)
                   THEN MAX(l.merged_at) END
       FROM mount_pr_links l
       JOIN session_worktrees m ON m.id = l.mount_id
       WHERE m.session_id = s.id AND l.state = 'merged')";

const FAILED_AT_SQL: &str = "
      (SELECT CASE WHEN COUNT(*) > 0 AND COUNT(*) = COUNT(a.last_finished_at)
                   THEN MAX(a.last_finished_at) END
       FROM live_agents a
       WHERE a.session_id = s.id AND a.status = 'failed')";

const UNSENT_ANSWER_SQL: &str = "(
        q.status = 'answered' AND q.user_answer IS NOT NULL
        AND q.answer_delivered_at IS NULL
        AND (q.answer_claimed_at IS NULL
          OR q.answer_claimed_at < CAST(unixepoch('subsec') * 1000 AS INTEGER) - 300000)
        AND EXISTS (
          SELECT 1 FROM live_agents a
          WHERE a.id = q.created_by_agent_id
            AND COALESCE(a.last_finished_at, 0) < q.answered_at)
        AND NOT EXISTS (
          SELECT 1 FROM open_questions o
          WHERE o.created_by_agent_id = q.created_by_agent_id AND o.status = 'open'))";

fn session_facts_sql() -> String {
    let is_settled = is_settled_sql();
    let is_failure_settled = format!(
        "({is_settled})
      AND {SETTLED_AT_SQL} IS NOT NULL
      AND {FAILED_AT_SQL} IS NOT NULL
      AND {FAILED_AT_SQL} < {SETTLED_AT_SQL}
      AND NOT EXISTS (
        SELECT 1 FROM live_agents a
        WHERE a.session_id = s.id AND a.started_at > {SETTLED_AT_SQL}
      )"
    );
    format!(
        "
    SELECT
      s.workspace_id,
      s.state_kind = 'error' AND NOT ({is_failure_settled}),
      s.state_kind IN ('running', 'starting') OR EXISTS (
        SELECT 1 FROM live_agents a
        WHERE a.session_id = s.id AND a.status = 'running'
      ),
      (SELECT COUNT(*) FROM open_questions q
        WHERE q.session_id = s.id AND (q.status = 'open' OR {UNSENT_ANSWER_SQL})),
      (SELECT COUNT(*) FROM resolve_threads t
        WHERE t.session_id = s.id AND t.state = 'needs_answer' AND {LIVE_THREAD_SQL}),
      (SELECT COUNT(*) FROM resolve_threads t
        WHERE t.session_id = s.id AND t.state = 'failed'
          AND t.state_reason LIKE 'publication_failed:%'
          AND t.origin_kind != 'diff_comment'
          AND {LIVE_THREAD_SQL}),
      EXISTS (
        SELECT 1 FROM mount_pr_links l
        JOIN session_worktrees m ON m.id = l.mount_id
        WHERE m.session_id = s.id AND m.is_attached = 1
          AND (s.active_mount_id IS NULL OR s.active_mount_id = m.id)
          AND l.state NOT IN ('merged', 'closed')
          AND CASE WHEN json_valid(l.snapshot_json)
                THEN json_extract(l.snapshot_json, '$.checks') ELSE NULL END = 'failure'
      ),
      NOT EXISTS (
        SELECT 1 FROM session_worktrees b
        WHERE b.id = s.active_mount_id AND TRIM(b.branch) = ''
      )
    FROM sessions s
    JOIN workspaces w ON w.id = s.workspace_id
    WHERE s.archived_at IS NULL AND s.deleted_at IS NULL AND w.deleted_at IS NULL"
    )
}

#[derive(Debug, Clone, Default, PartialEq, Eq)]
struct SessionFacts {
    is_errored: bool,
    is_live: bool,
    open_questions: i64,
    fix_needs_you: i64,
    push_failed: i64,
    is_ci_failing: bool,
}

impl SessionFacts {
    fn on_branch_only(self, is_on_branch: bool) -> Self {
        if is_on_branch {
            return self;
        }
        SessionFacts {
            fix_needs_you: 0,
            push_failed: 0,
            is_ci_failing: false,
            ..self
        }
    }

    fn items_of(&self, index: usize) -> i64 {
        match index {
            0 => i64::from(self.is_errored),
            1 => self.push_failed,
            2 => self.open_questions,
            3 => self.fix_needs_you,
            _ => i64::from(self.is_ci_failing),
        }
    }

    fn held(&self) -> Vec<usize> {
        (0..REASONS.len())
            .filter(|index| self.items_of(*index) > 0)
            .collect()
    }

    fn counted(&self) -> Option<Vec<usize>> {
        let held = self.held();
        let winner = held.first().copied()?;
        let blocker = held
            .iter()
            .copied()
            .find(|index| REASONS[*index].kind != Kind::Other);
        let is_attention = match blocker {
            Some(blocker) if blocker == winner || self.is_live => true,
            _ => !self.is_live,
        };
        is_attention.then_some(held)
    }
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceAttentionRow {
    pub workspace_id: String,
    pub count: i64,
    pub tone: &'static str,
    pub reasons: Vec<&'static str>,
}

#[derive(Default)]
struct Tally {
    count: i64,
    has_danger: bool,
    is_held: [bool; REASONS.len()],
}

fn session_facts(conn: &Connection) -> Result<Vec<(String, SessionFacts)>, rusqlite::Error> {
    let mut stmt = conn.prepare(&session_facts_sql())?;
    let rows = stmt.query_map([], |row| {
        let facts = SessionFacts {
            is_errored: row.get::<_, i64>(1)? != 0,
            is_live: row.get::<_, i64>(2)? != 0,
            open_questions: row.get(3)?,
            fix_needs_you: row.get(4)?,
            push_failed: row.get(5)?,
            is_ci_failing: row.get::<_, i64>(6)? != 0,
        };
        Ok((
            row.get::<_, String>(0)?,
            facts.on_branch_only(row.get::<_, i64>(7)? != 0),
        ))
    })?;
    rows.collect()
}

fn workspace_attention(conn: &Connection) -> Result<Vec<WorkspaceAttentionRow>, rusqlite::Error> {
    let mut tallies: Vec<(String, Tally)> = Vec::new();
    for (workspace_id, facts) in session_facts(conn)? {
        let Some(held) = facts.counted() else {
            continue;
        };
        let position = match tallies.iter().position(|(id, _)| *id == workspace_id) {
            Some(position) => position,
            None => {
                tallies.push((workspace_id, Tally::default()));
                tallies.len() - 1
            }
        };
        let tally = &mut tallies[position].1;
        tally.count += 1;
        for index in held {
            tally.is_held[index] = true;
            if REASONS[index].tone == Tone::Danger {
                tally.has_danger = true;
            }
        }
    }
    tallies.sort_by(|left, right| left.0.cmp(&right.0));
    Ok(tallies
        .into_iter()
        .map(|(workspace_id, tally)| WorkspaceAttentionRow {
            workspace_id,
            count: tally.count,
            tone: match tally.has_danger {
                true => "danger",
                false => "warning",
            },
            reasons: REASONS
                .iter()
                .enumerate()
                .filter(|(index, _)| tally.is_held[*index])
                .map(|(_, reason)| reason.code)
                .collect(),
        })
        .collect())
}

#[tauri::command]
pub async fn workspaces_attention(
    state: State<'_, Db>,
) -> Result<Vec<WorkspaceAttentionRow>, PhaseError> {
    let conn = state.0.lock().map_err(|_| PhaseError::Poisoned)?;
    workspace_attention(&conn).map_err(PhaseError::Db)
}

#[cfg(test)]
mod tests;
