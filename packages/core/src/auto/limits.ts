export const AUTO_TURN_CEILING_USD = 0.5;

export const AUTO_DELEGATION_DEADLINE_MINUTES = 30;

export const AUTO_CHILD_IDLE_MINUTES = 30;

export const AUTO_STALE_DECIDE_MS = 10 * 60 * 1000;

export const AUTO_TREE_DEPTH = 2;

export const AUTO_SUBSTEPS_PER_PARENT = 2;

export const AUTO_TREE_LIMITS = {
  questionCyclesPerDelegation: 3,
  noProgressStreak: 3,
  refusalsPerUserMessage: 2,
  returnsPerDelegation: 2,
  rebriefsPerTask: 3,
  returnsPerTreeWindow: 6,
} as const;

export const AUTO_CHILD_MESSAGE_CHARS = 2_000;

export const AUTO_RETURNS_WINDOW_MS = 30 * 60_000;

export const AUTO_MAX_RUNNING_CHILDREN = 4;

export const AUTO_AUX_RESERVATION_USD = 0.05;

export const AUTO_OWNER_LEASE_MS = 30_000;

export const AUTO_OUTBOX_CLAIM_MS = 60_000;

export const AUTO_LEDGER_MAX_ARTIFACTS = 20;

export const AUTO_LEDGER_CHAR_BUDGET = 3_000;

export const AUTO_LEDGER_OUTLINE_CHARS = 400;

export const AUTO_DELIVERY_ARTIFACT_CHARS = 6_000;

export const AUTO_DELIVERY_ARTIFACTS_TOTAL_CHARS = 24_000;

export const AUTO_DIGEST_SETTLED_MAX = 8;

export const AUTO_DIGEST_TASK_CHARS = 160;

export const AUTO_DELIVERY_UNSIGNED_CHARS = 1_200;

export const AUTO_DELIVERY_UNSIGNED_TAIL_CHARS = 300;

export const AUTO_ENVELOPE_NEEDS_CHARS = 200;

export const AUTO_ENVELOPE_NOTES_MAX = 3;

export const AUTO_ENVELOPE_NOTE_CHARS = 120;

export const AUTO_RUN_LEDGER_CHARS = 2_500;

export const AUTO_RUN_LEDGER_REFUSED_MAX = 5;

export const AUTO_LEAD_EXCHANGES = 3;

export const AUTO_LEAD_EXCHANGE_CHARS = 1_500;

export const AUTO_USER_ASK_CHARS = 240;

export const AUTO_USER_ASKS_CHARS = 12_000;

export const AUTO_OLD_ASK_CHARS = 80;

export const AUTO_ANSWERS_MAX = 20;

export const AUTO_FILES_MAX = 60;

export const AUTO_REPORTS_CHARS = 12_000;

export const AUTO_REPORT_CHARS = 4_000;

export const AUTO_REVISE_ASK_CHARS = 240;

export const AUTO_BRIEF_VERSION = 2;

export const AUTO_BRIEF_DECISION_CHARS = 600;

export const AUTO_FACTS_MOUNTS_MAX = 4;

export const AUTO_FACTS_CHARS = 6_000;

export const AUTO_FACTS_FETCH_MS = 30_000;

export const AUTO_FACTS_COMMITS_MAX = 30;

export const AUTO_FACTS_THREADS_MAX = 20;

export const AUTO_FACTS_CHECKS_MAX = 30;

export const AUTO_FACTS_THREAD_CHARS = 240;
