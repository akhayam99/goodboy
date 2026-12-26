import type { SessionEventKind } from '@goodboy/types';
import type { Tone } from '@goodboy/ui';
import type { IconGlyph } from '@goodboy/ui/icons';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { WORK_STATE_TONE } from '../../../../../shared/utils/workStateTone';
import { pullRequestStateToneOf } from '../../../../branch/pullRequestStateToneOf';
import { workOutcomeOf } from '../../../../scripts/workOutcomeOf';
import type { TimelineTopLevelEntry } from '../../../timeline/buildTimelineGroups';
import type { SpineResult } from '../../../timeline/sessionSpineTypes';

export type TrailMark = Readonly<{
  icon: IconGlyph;
  tone: Tone;
}>;

type EventParams = {
  readonly kind: SessionEventKind;
};

type PlainParams = {
  readonly icon: IconGlyph;
};

type ResultParams = {
  readonly result: SpineResult;
};

type EntryParams = {
  readonly entry: TimelineTopLevelEntry | null;
};

const neutralMarkOf = ({ icon }: PlainParams): TrailMark => ({ icon, tone: 'neutral' });

const markOfEvent = ({ kind }: EventParams): TrailMark => {
  switch (kind) {
    case 'pr_created':
    case 'pr_discovered':
    case 'pr_ready':
      return pullRequestStateToneOf({ state: 'open' });
    case 'pr_approved':
      return { icon: CONCEPT_ICONS.runDone, tone: WORK_STATE_TONE.approved };
    case 'pr_merged':
      return pullRequestStateToneOf({ state: 'merged' });
    case 'pr_closed':
      return pullRequestStateToneOf({ state: 'closed' });
    case 'history_pushed':
      return neutralMarkOf({ icon: CONCEPT_ICONS.push });
    case 'history_rewritten':
    case 'history_restored':
    case 'rebase_requested':
      return neutralMarkOf({ icon: CONCEPT_ICONS.commits });
    case 'history_stopped':
      return { icon: CONCEPT_ICONS.commits, tone: WORK_STATE_TONE.conflicts };
    case 'issue_linked':
    case 'issue_unlinked':
    case 'external_task_created':
      return neutralMarkOf({ icon: CONCEPT_ICONS.issues });
    case 'project_materialized':
    case 'project_materialization_proposed':
    case 'project_materialization_dismissed':
    case 'project_detached':
      return neutralMarkOf({ icon: CONCEPT_ICONS.projectRepo });
    case 'project_materialization_refused':
      return { icon: CONCEPT_ICONS.projectRepo, tone: WORK_STATE_TONE.failed };
    case 'question_dismissed':
    case 'question_restored':
      return neutralMarkOf({ icon: CONCEPT_ICONS.questions });
    case 'decisions_changed':
      return neutralMarkOf({ icon: CONCEPT_ICONS.decisions });
    case 'workflow_started':
    case 'workflow_discarded':
    case 'workflow_restored':
    case 'workflow_closed':
    case 'workflow_deleted':
      return neutralMarkOf({ icon: CONCEPT_ICONS.runs });
    case 'session_archived':
      return neutralMarkOf({ icon: CONCEPT_ICONS.archive });
    case 'session_restored':
      return neutralMarkOf({ icon: CONCEPT_ICONS.restore });
    case 'worktree_created':
    case 'write_destination_changed':
      return neutralMarkOf({ icon: CONCEPT_ICONS.worktree });
    case 'branch_created':
    case 'branch_switched':
    case 'branch_deleted':
    case 'branch_restored':
      return neutralMarkOf({ icon: CONCEPT_ICONS.branch });
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
};

const RESULT_MARK = {
  files: neutralMarkOf({ icon: CONCEPT_ICONS.diff }),
  plan: neutralMarkOf({ icon: CONCEPT_ICONS.plan }),
  report: neutralMarkOf({ icon: CONCEPT_ICONS.report }),
  wireframe: neutralMarkOf({ icon: CONCEPT_ICONS.wireframe }),
  learning: neutralMarkOf({ icon: CONCEPT_ICONS.learning }),
  history: neutralMarkOf({ icon: CONCEPT_ICONS.commits }),
  refused: { icon: CONCEPT_ICONS.permissionDenied, tone: WORK_STATE_TONE.failed },
} as const satisfies Readonly<Record<SpineResult, TrailMark>>;

export const trailMarkOfResult = ({ result }: ResultParams): TrailMark => RESULT_MARK[result];

export const trailMarkOfEntry = ({ entry }: EntryParams): TrailMark => {
  if (entry === null) {
    return neutralMarkOf({ icon: CONCEPT_ICONS.timeline });
  }
  switch (entry.kind) {
    case 'event':
      return markOfEvent({ kind: entry.event.kind });
    case 'plan':
      return RESULT_MARK.plan;
    case 'artifact':
      return RESULT_MARK[entry.artifact.kind];
    case 'learning':
      return RESULT_MARK.learning;
    case 'question':
      return neutralMarkOf({ icon: CONCEPT_ICONS.questionAnswered });
    case 'issue':
      return neutralMarkOf({ icon: CONCEPT_ICONS.issues });
    case 'branch':
      return neutralMarkOf({ icon: CONCEPT_ICONS.branch });
    case 'work':
      return {
        icon: CONCEPT_ICONS.terminal,
        tone:
          workOutcomeOf({ endedAt: entry.work.endedAt, exitCode: entry.work.exitCode }) === 'error'
            ? WORK_STATE_TONE.failed
            : 'neutral',
      };
    case 'agent':
      return neutralMarkOf({ icon: CONCEPT_ICONS.agents });
    default: {
      const exhaustive: never = entry;
      return exhaustive;
    }
  }
};
