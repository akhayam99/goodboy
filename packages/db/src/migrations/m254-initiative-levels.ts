export const m254InitiativeLevels = `
CREATE TEMP TABLE m254_targets AS
WITH
approval AS (
  SELECT COALESCE((SELECT value FROM settings WHERE key = 'agents.autoPlanApproval'), '') = 'false' AS is_off
),
stored AS (
  SELECT w.id AS workspace_id,
         w.default_permission_mode AS mode,
         CASE WHEN json_valid(lv.value) THEN lv.value ELSE '{}' END AS level_raw,
         CASE WHEN json_valid(pv.value) AND json_type(pv.value) = 'object' THEN pv.value ELSE '{}' END AS default_rows,
         CASE WHEN json_valid(w.workflow_rules) THEN json_extract(w.workflow_rules, '$.autonomy') END AS rules_autonomy
    FROM workspaces w
    LEFT JOIN workspace_values lv ON lv.workspace_id = w.id AND lv.key = 'auto.level'
    LEFT JOIN workspace_values pv ON pv.workspace_id = w.id AND pv.key = 'auto.permissions'
),
raw_targets AS (
  SELECT s.workspace_id, NULL AS session_id, s.mode, s.default_rows, '{}' AS lead_rows,
         json_extract(s.level_raw, '$.defaultLevel') AS stored_level,
         0 AS has_tree, 0 AS has_entry, s.rules_autonomy
    FROM stored s
  UNION ALL
  SELECT s.workspace_id, se.id, se.permission_mode, s.default_rows,
         CASE WHEN json_valid(t.permissions) AND json_type(t.permissions) = 'object' THEN t.permissions ELSE '{}' END,
         CASE WHEN entry.value IN ('step', 'plan', 'run') THEN entry.value
              ELSE json_extract(s.level_raw, '$.defaultLevel') END,
         t.id IS NOT NULL,
         entry.value IN ('step', 'plan', 'run'),
         s.rules_autonomy
    FROM sessions se
    JOIN stored s ON s.workspace_id = se.workspace_id
    LEFT JOIN auto_trees t ON t.session_id = se.id
    LEFT JOIN json_each(s.level_raw, '$.sessions') entry ON entry.key = se.id
),
layered AS (
  SELECT r.*,
         CASE WHEN r.stored_level IN ('step', 'plan', 'run') THEN r.stored_level ELSE 'plan' END AS old_level,
         (SELECT is_off FROM approval) AS is_approval_off,
         CASE
           WHEN json_extract(r.lead_rows, '$.approvePlan') IN ('ask', 'skip') THEN json_extract(r.lead_rows, '$.approvePlan')
           WHEN json_extract(r.default_rows, '$.approvePlan') IN ('ask', 'skip') THEN json_extract(r.default_rows, '$.approvePlan')
         END AS approve_row,
         CASE
           WHEN json_extract(r.lead_rows, '$.startReaders') IN ('ask', 'free') THEN json_extract(r.lead_rows, '$.startReaders')
           WHEN json_extract(r.default_rows, '$.startReaders') IN ('ask', 'free') THEN json_extract(r.default_rows, '$.startReaders')
         END AS readers_row,
         CASE
           WHEN json_extract(r.lead_rows, '$.startWriters') IN ('ask', 'afterPlan', 'free') THEN json_extract(r.lead_rows, '$.startWriters')
           WHEN json_extract(r.default_rows, '$.startWriters') IN ('ask', 'afterPlan', 'free') THEN json_extract(r.default_rows, '$.startWriters')
         END AS writers_row,
         CASE
           WHEN json_extract(r.lead_rows, '$.push') IN ('ask', 'whenChecksPass') THEN json_extract(r.lead_rows, '$.push')
           WHEN json_extract(r.default_rows, '$.push') IN ('ask', 'whenChecksPass') THEN json_extract(r.default_rows, '$.push')
         END AS push_row,
         CASE
           WHEN json_extract(r.lead_rows, '$.dependencies') IN ('ask', 'allow') THEN json_extract(r.lead_rows, '$.dependencies')
           WHEN json_extract(r.default_rows, '$.dependencies') IN ('ask', 'allow') THEN json_extract(r.default_rows, '$.dependencies')
         END AS dependencies_row,
         CASE
           WHEN json_extract(r.lead_rows, '$.protectedFiles') IN ('ask', 'allow') THEN json_extract(r.lead_rows, '$.protectedFiles')
           WHEN json_extract(r.default_rows, '$.protectedFiles') IN ('ask', 'allow') THEN json_extract(r.default_rows, '$.protectedFiles')
         END AS protected_row,
         CASE
           WHEN json_extract(r.lead_rows, '$.addProject') IN ('ask', 'whenAllowed', 'allow') THEN json_extract(r.lead_rows, '$.addProject')
           WHEN json_extract(r.default_rows, '$.addProject') IN ('ask', 'whenAllowed', 'allow') THEN json_extract(r.default_rows, '$.addProject')
         END AS add_project_row,
         CASE
           WHEN json_extract(r.lead_rows, '$.closeWork') IN ('you', 'lead') THEN json_extract(r.lead_rows, '$.closeWork')
           WHEN json_extract(r.default_rows, '$.closeWork') IN ('you', 'lead') THEN json_extract(r.default_rows, '$.closeWork')
         END AS close_row
    FROM raw_targets r
),
effective AS (
  SELECT l.workspace_id, l.session_id, l.mode, l.old_level, l.has_tree, l.has_entry, l.rules_autonomy,
         COALESCE(l.approve_row, CASE WHEN l.is_approval_off THEN 'skip' END,
           CASE l.old_level WHEN 'run' THEN 'skip' ELSE 'ask' END) AS approve_plan,
         l.approve_row IS NULL AND l.is_approval_off AS is_approval_from_setting,
         COALESCE(l.readers_row, CASE l.old_level WHEN 'step' THEN 'ask' ELSE 'free' END) AS start_readers,
         COALESCE(l.writers_row,
           CASE l.old_level WHEN 'step' THEN 'ask' WHEN 'plan' THEN 'afterPlan' ELSE 'free' END) AS writers_resolved,
         l.writers_row IS NULL AS is_writers_from_level,
         COALESCE(l.push_row, 'whenChecksPass') AS push,
         COALESCE(l.dependencies_row, 'allow') AS dependencies,
         COALESCE(l.protected_row, 'allow') AS protected_files,
         COALESCE(l.add_project_row,
           CASE l.old_level WHEN 'step' THEN 'ask' WHEN 'plan' THEN 'whenAllowed' ELSE 'allow' END) AS add_project,
         COALESCE(l.close_row, 'you') AS close_work
    FROM layered l
),
normalised AS (
  SELECT e.*,
         CASE
           WHEN e.writers_resolved = 'afterPlan' AND e.approve_plan = 'skip'
             THEN CASE WHEN e.is_approval_from_setting AND e.is_writers_from_level THEN 'free' ELSE 'ask' END
           ELSE e.writers_resolved
         END AS start_writers
    FROM effective e
),
leveled AS (
  SELECT n.*,
         CASE
           WHEN n.start_readers = 'ask' OR n.mode IN ('plan', 'default', 'dontAsk') THEN 1
           WHEN n.start_writers = 'ask' OR n.push = 'ask' OR n.add_project = 'ask' OR n.mode = 'acceptEdits' THEN 2
           ELSE 3
         END AS level
    FROM normalised n
)
SELECT workspace_id, session_id, old_level, rules_autonomy,
       MIN(level) AS level,
       MAX(has_tree) AS has_tree,
       MAX(has_entry) AS has_entry,
       MAX(approve_plan = 'skip') AS was_plan_skipped,
       MAX(start_readers = 'free') AS were_readers_free,
       MAX(CASE start_writers WHEN 'free' THEN 2 WHEN 'afterPlan' THEN 1 ELSE 0 END) AS writers_rank,
       MAX(push = 'whenChecksPass') AS was_push_free,
       MAX(dependencies = 'allow') AS were_dependencies_free,
       MAX(protected_files = 'allow') AS were_protected_free,
       MAX(CASE add_project WHEN 'allow' THEN 2 WHEN 'whenAllowed' THEN 1 ELSE 0 END) AS add_project_rank,
       MAX(close_work = 'lead') AS was_close_lead,
       MAX(CASE mode WHEN 'bypassPermissions' THEN 2 WHEN 'acceptEdits' THEN 1 ELSE 0 END) AS mode_rank
  FROM leveled
 GROUP BY workspace_id, session_id;

DELETE FROM workspace_values WHERE key IN ('auto.level', 'auto.levelNotice');

INSERT INTO workspace_values (workspace_id, key, value, updated_at)
SELECT d.workspace_id, 'auto.level',
       json_object(
         'defaultLevel', d.level,
         'sessions', json((
           SELECT json_group_object(s.session_id, s.level)
             FROM m254_targets s
            WHERE s.workspace_id = d.workspace_id
              AND s.session_id IS NOT NULL
              AND (s.has_tree OR s.has_entry OR s.level < d.level)
         ))
       ),
       CAST(strftime('%s', 'now') AS INTEGER) * 1000
  FROM m254_targets d
 WHERE d.session_id IS NULL;

INSERT INTO workspace_values (workspace_id, key, value, updated_at)
SELECT n.workspace_id, 'auto.levelNotice', n.notice, CAST(strftime('%s', 'now') AS INTEGER) * 1000
  FROM (
    SELECT d.workspace_id,
           json_object(
             'level', d.level,
             'isFourOffered', json(CASE WHEN d.old_level = 'run' OR d.rules_autonomy = 'run' THEN 'true' ELSE 'false' END),
             'stricter', json_array(
               CASE WHEN d.was_plan_skipped THEN 'approvePlan' END,
               CASE WHEN d.were_readers_free AND d.level = 1 THEN 'startReaders' END,
               CASE WHEN d.writers_rank > CASE WHEN d.level = 3 THEN 1 ELSE 0 END THEN 'startWriters' END,
               CASE WHEN d.was_push_free AND d.level < 3 THEN 'push' END,
               CASE WHEN d.were_dependencies_free THEN 'dependencies' END,
               CASE WHEN d.were_protected_free THEN 'protectedFiles' END,
               CASE WHEN d.add_project_rank > CASE WHEN d.level = 3 THEN 1 ELSE 0 END THEN 'addProject' END,
               CASE WHEN d.was_close_lead THEN 'closeWork' END,
               CASE WHEN d.mode_rank > d.level - 1 THEN 'toolMode' END
             )
           ) AS notice
      FROM m254_targets d
     WHERE d.session_id IS NULL
  ) n;

UPDATE workspace_values
   SET value = json_set(value, '$.stricter', json((
         SELECT json_group_array(entry.value) FROM json_each(workspace_values.value, '$.stricter') entry
          WHERE entry.type = 'text'
       )))
 WHERE key = 'auto.levelNotice';

DELETE FROM workspace_values
 WHERE key = 'auto.levelNotice'
   AND json_array_length(value, '$.stricter') = 0
   AND json_extract(value, '$.isFourOffered') = 0;

UPDATE workspaces
   SET workflow_rules = json_set(workflow_rules, '$.autonomy',
         CASE json_extract(workflow_rules, '$.autonomy') WHEN 'step' THEN 1 ELSE 3 END)
 WHERE json_valid(workflow_rules)
   AND json_extract(workflow_rules, '$.autonomy') IN ('step', 'plan', 'run');

UPDATE session_workflows
   SET rules_snapshot = json_set(rules_snapshot, '$.autonomy',
         CASE json_extract(rules_snapshot, '$.autonomy') WHEN 'step' THEN 1 ELSE 3 END)
 WHERE json_valid(rules_snapshot)
   AND json_extract(rules_snapshot, '$.autonomy') IN ('step', 'plan', 'run');

DROP TABLE m254_targets;
`;
