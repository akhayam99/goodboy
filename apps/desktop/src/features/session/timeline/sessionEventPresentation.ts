import type { SessionEvent, SessionEventKind, SessionEventPayload } from '@goodboy/types';
import { historyStopCause } from '../../history/historyStopCause';
import { computerWord } from '../../../shared/platform/computerWord';

export const SESSION_ARCHIVED_TITLE = 'Session archived';

export const SESSION_RESTORED_TITLE = 'Session restored';

type TimelineValueVariant = 'project' | 'branch' | 'path' | 'pull-request' | 'issue' | 'workflow';

export type TimelineLabelSegment =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'value'; readonly text: string; readonly variant: TimelineValueVariant };

type PayloadParams = {
  readonly payload: SessionEventPayload | null;
};

const issueSegments = ({ payload }: PayloadParams): ReadonlyArray<TimelineLabelSegment> => {
  const identifier = payload?.identifier ?? null;
  const title = payload?.title ?? null;
  if (identifier != null && title != null) {
    return [
      { kind: 'value', text: identifier, variant: 'issue' },
      { kind: 'text', text: `: ${title}` },
    ];
  }
  if (identifier != null) {
    return [{ kind: 'value', text: identifier, variant: 'issue' }];
  }
  return [{ kind: 'text', text: title ?? 'an issue' }];
};

const prSegment = ({ payload }: PayloadParams): TimelineLabelSegment =>
  payload?.number == null
    ? { kind: 'text', text: 'Pull request' }
    : { kind: 'value', text: `#${payload.number}`, variant: 'pull-request' };

const workflowSegment = ({ payload }: PayloadParams): TimelineLabelSegment =>
  payload?.workflowName == null
    ? { kind: 'text', text: 'Run' }
    : { kind: 'value', text: payload.workflowName, variant: 'workflow' };

type DecisionDiff = {
  readonly additions: number;
  readonly deletions: number;
};

export const decisionDiff = ({ payload }: PayloadParams): DecisionDiff => {
  const replaced = payload?.replaced ?? 0;
  return {
    additions: (payload?.added ?? 0) + replaced + (payload?.restored ?? 0),
    deletions:
      (payload?.removed ?? 0) + replaced + (payload?.withdrawn ?? 0) + (payload?.merged ?? 0),
  };
};

export const isEmptyDecisionDiff = ({ payload }: PayloadParams): boolean => {
  const { additions, deletions } = decisionDiff({ payload });
  return additions === 0 && deletions === 0;
};

const CONTEXT_LABEL = 'Context';

const decisionsChangedLabel = ({ payload }: PayloadParams): string =>
  payload?.consolidatedAfter === undefined
    ? CONTEXT_LABEL
    : `${CONTEXT_LABEL} consolidated after ${payload.consolidatedAfter}`;

type TitleParams = {
  readonly event: SessionEvent;
  readonly repeatCount?: number;
};

type HistoryEventKind = Extract<SessionEventKind, `history_${string}`>;

const branchSegment = ({ payload }: PayloadParams): TimelineLabelSegment =>
  payload?.branch == null
    ? { kind: 'text', text: 'the branch' }
    : { kind: 'value', text: payload.branch, variant: 'branch' };

const stopDetail = ({ payload }: PayloadParams): string => {
  const files = payload?.files ?? [];
  if (payload?.reason !== 'stuck' && files.length > 0) {
    return ` · conflict in ${files.join(', ')}`;
  }
  const cause = historyStopCause({ reason: payload?.reason, message: payload?.title });
  return cause === null ? '' : ` · ${cause}`;
};

type StopLeadParams = {
  readonly isRebase: boolean;
};

const historyStopLead = ({ isRebase }: StopLeadParams): TimelineLabelSegment => ({
  kind: 'text',
  text: isRebase ? 'Rebase of ' : 'Rewrite of ',
});

type StopTitleParams = {
  readonly event: SessionEvent;
};

export const historyStopTitleOf = ({ event }: StopTitleParams): string =>
  [
    historyStopLead({ isRebase: event.payload?.origin === 'rebase' }),
    branchSegment({ payload: event.payload }),
    { kind: 'text', text: ' stopped' } satisfies TimelineLabelSegment,
  ]
    .map((segment) => segment.text)
    .join('');

const historyEventLabel = ({
  kind,
  payload,
  repeatCount = 1,
}: {
  readonly kind: HistoryEventKind;
  readonly payload: SessionEventPayload | null;
  readonly repeatCount?: number;
}): ReadonlyArray<TimelineLabelSegment> => {
  const isRebase = payload?.origin === 'rebase';
  if (kind === 'history_rewritten') {
    const summary =
      payload?.summary == null || payload.summary === '' ? '' : ` · ${payload.summary}`;
    const code =
      payload?.isTreeEqual === true
        ? ' · same code'
        : payload?.isTreeEqual === false
          ? ' · the code changes'
          : '';
    return isRebase
      ? [
          { kind: 'text', text: 'Rebased ' },
          branchSegment({ payload }),
          { kind: 'text', text: ' on main' },
        ]
      : [
          { kind: 'text', text: 'Rewrote ' },
          branchSegment({ payload }),
          { kind: 'text', text: `${summary}${code}` },
        ];
  }
  if (kind === 'history_pushed') {
    const pr = payload?.prNumber == null ? '' : ` · PR #${payload.prNumber} updated`;
    return [
      { kind: 'text', text: 'Pushed the new history of ' },
      branchSegment({ payload }),
      { kind: 'text', text: pr },
    ];
  }
  if (kind === 'history_stopped') {
    return [
      historyStopLead({ isRebase }),
      branchSegment({ payload }),
      {
        kind: 'text',
        text: ` stopped${repeatCount > 1 ? ` ×${repeatCount}` : ''}${stopDetail({ payload })}`,
      },
    ];
  }
  if (payload?.reason === 'kept') {
    return [
      { kind: 'text', text: 'Kept ' },
      branchSegment({ payload }),
      { kind: 'text', text: ' as it was' },
    ];
  }
  return [{ kind: 'text', text: 'Restored the previous history of ' }, branchSegment({ payload })];
};

export const sessionEventLabel = ({
  event,
  repeatCount,
}: TitleParams): ReadonlyArray<TimelineLabelSegment> => {
  const { payload } = event;
  switch (event.kind) {
    case 'worktree_created':
      return payload?.worktreePath == null
        ? [{ kind: 'text', text: 'Session folder created' }]
        : [
            { kind: 'text', text: 'Session folder created at ' },
            { kind: 'value', text: payload.worktreePath, variant: 'path' },
          ];
    case 'branch_created':
      return payload?.branch == null
        ? [{ kind: 'text', text: 'Branch created' }]
        : [
            { kind: 'text', text: 'Branch ' },
            { kind: 'value', text: payload.branch, variant: 'branch' },
            { kind: 'text', text: ' created' },
          ];
    case 'branch_switched':
      return payload?.from == null || payload.to == null
        ? [{ kind: 'text', text: 'Branch switched' }]
        : [
            { kind: 'text', text: 'Branch ' },
            { kind: 'value', text: payload.from, variant: 'branch' },
            { kind: 'text', text: ' → ' },
            { kind: 'value', text: payload.to, variant: 'branch' },
          ];
    case 'branch_deleted':
      return payload?.branch == null
        ? [{ kind: 'text', text: 'Branch deleted' }]
        : [
            { kind: 'text', text: 'Deleted ' },
            { kind: 'value', text: payload.branch, variant: 'branch' },
            {
              kind: 'text',
              text:
                payload.onOrigin === true
                  ? ` on this ${computerWord()} and on origin`
                  : ` on this ${computerWord()}`,
            },
          ];
    case 'branch_restored':
      return payload?.branch == null
        ? [{ kind: 'text', text: 'Branch restored' }]
        : [
            { kind: 'text', text: 'Restored ' },
            { kind: 'value', text: payload.branch, variant: 'branch' },
          ];
    case 'issue_linked':
      return [{ kind: 'text', text: 'Linked ' }, ...issueSegments({ payload })];
    case 'issue_unlinked':
      return [{ kind: 'text', text: 'Unlinked ' }, ...issueSegments({ payload })];
    case 'pr_created':
      return payload?.title == null
        ? [{ kind: 'text', text: 'Opened ' }, prSegment({ payload })]
        : [
            { kind: 'text', text: 'Opened ' },
            prSegment({ payload }),
            { kind: 'text', text: `: ${payload.title}` },
          ];
    case 'pr_discovered':
      return payload?.title == null
        ? [{ kind: 'text', text: 'Found ' }, prSegment({ payload })]
        : [
            { kind: 'text', text: 'Found ' },
            prSegment({ payload }),
            { kind: 'text', text: `: ${payload.title}` },
          ];
    case 'pr_ready':
      return [prSegment({ payload }), { kind: 'text', text: ' ready for review' }];
    case 'pr_approved':
      return [prSegment({ payload }), { kind: 'text', text: ' approved' }];
    case 'pr_merged':
      return [prSegment({ payload }), { kind: 'text', text: ' merged' }];
    case 'pr_closed':
      return [prSegment({ payload }), { kind: 'text', text: ' closed' }];
    case 'workflow_started':
      return [workflowSegment({ payload }), { kind: 'text', text: ' started' }];
    case 'workflow_discarded':
      return [workflowSegment({ payload }), { kind: 'text', text: ' discarded' }];
    case 'workflow_restored':
      return [workflowSegment({ payload }), { kind: 'text', text: ' restored' }];
    case 'workflow_closed':
      return [
        { kind: 'text', text: 'Closed ' },
        workflowSegment({ payload }),
        { kind: 'text', text: ' by you' },
      ];
    case 'workflow_deleted':
      return [workflowSegment({ payload }), { kind: 'text', text: ' deleted' }];
    case 'decisions_changed':
      return [{ kind: 'text', text: decisionsChangedLabel({ payload }) }];
    case 'project_materialized': {
      const branch = payload?.branch ?? '';
      const onBranch: ReadonlyArray<TimelineLabelSegment> =
        branch === ''
          ? []
          : [
              { kind: 'text', text: ' on ' },
              { kind: 'value', text: branch, variant: 'branch' },
            ];
      if (payload?.projectName == null) {
        return [{ kind: 'text', text: 'Project added' }, ...onBranch];
      }
      return [
        { kind: 'text', text: 'Added ' },
        { kind: 'value', text: payload.projectName, variant: 'project' },
        ...onBranch,
      ];
    }
    case 'project_materialization_refused': {
      const reason = payload?.reason ?? 'No reason given';
      if (payload?.projectName == null) {
        return [{ kind: 'text', text: `Couldn't add a project: ${reason}` }];
      }
      return [
        { kind: 'text', text: "Couldn't add " },
        { kind: 'value', text: payload.projectName, variant: 'project' },
        { kind: 'text', text: `: ${reason}` },
      ];
    }
    case 'project_materialization_proposed':
      return payload?.projectName == null
        ? [{ kind: 'text', text: 'Asked to add a project' }]
        : [
            { kind: 'text', text: 'Asked to add ' },
            { kind: 'value', text: payload.projectName, variant: 'project' },
          ];
    case 'project_materialization_dismissed':
      return payload?.projectName == null
        ? [{ kind: 'text', text: 'Declined adding a project' }]
        : [
            { kind: 'text', text: 'Declined adding ' },
            { kind: 'value', text: payload.projectName, variant: 'project' },
          ];
    case 'project_detached':
      return payload?.projectName == null
        ? [{ kind: 'text', text: 'Removed a project' }]
        : [
            { kind: 'text', text: 'Removed ' },
            { kind: 'value', text: payload.projectName, variant: 'project' },
          ];
    case 'external_task_created':
      return [{ kind: 'text', text: 'Created ' }, ...issueSegments({ payload })];
    case 'rebase_requested': {
      const base = payload?.branch ?? null;
      const behind = payload?.behind == null ? '' : ` (${payload.behind} behind)`;
      const onBase: ReadonlyArray<TimelineLabelSegment> =
        base == null
          ? []
          : [
              { kind: 'text', text: ' on ' },
              { kind: 'value', text: base, variant: 'branch' },
              { kind: 'text', text: behind },
            ];
      if (payload?.projectName == null) {
        return [{ kind: 'text', text: 'Rebase started' }, ...onBase];
      }
      return [
        { kind: 'text', text: 'Rebase of ' },
        { kind: 'value', text: payload.projectName, variant: 'project' },
        { kind: 'text', text: ' started' },
        ...onBase,
      ];
    }
    case 'session_archived':
      return [{ kind: 'text', text: SESSION_ARCHIVED_TITLE }];
    case 'session_restored':
      return [{ kind: 'text', text: SESSION_RESTORED_TITLE }];
    case 'write_destination_changed': {
      const branch = payload?.branch ?? '';
      const onBranch: ReadonlyArray<TimelineLabelSegment> =
        branch === ''
          ? []
          : [
              { kind: 'text', text: ' on ' },
              { kind: 'value', text: branch, variant: 'branch' },
            ];
      if (payload?.projectName == null) {
        return [{ kind: 'text', text: 'Write destination changed' }, ...onBranch];
      }
      return [
        { kind: 'text', text: 'Writes now go to ' },
        { kind: 'value', text: payload.projectName, variant: 'project' },
        ...onBranch,
      ];
    }
    case 'question_dismissed':
      return payload?.title == null
        ? [{ kind: 'text', text: 'Question discarded' }]
        : [{ kind: 'text', text: `Question discarded: ${payload.title}` }];
    case 'question_restored':
      return payload?.title == null
        ? [{ kind: 'text', text: 'Question brought back' }]
        : [{ kind: 'text', text: `Question brought back: ${payload.title}` }];
    case 'history_rewritten':
    case 'history_pushed':
    case 'history_stopped':
    case 'history_restored':
      return historyEventLabel({
        kind: event.kind,
        payload,
        ...(repeatCount === undefined ? {} : { repeatCount }),
      });
    default: {
      const exhaustive: never = event.kind;
      return exhaustive;
    }
  }
};

const TIMELINE_PROJECT_NAME_LIMIT = 3;

type ProjectListParams = {
  readonly names: ReadonlyArray<string>;
  readonly limit: number;
};

const projectListSegments = ({
  names,
  limit,
}: ProjectListParams): ReadonlyArray<TimelineLabelSegment> => {
  const shown = names.length > limit + 1 ? names.slice(0, limit) : names;
  const hidden = names.length - shown.length;
  const segments: TimelineLabelSegment[] = [];
  for (const [index, name] of shown.entries()) {
    if (index > 0) {
      const isLast = index === shown.length - 1 && hidden === 0;
      segments.push({ kind: 'text', text: isLast ? ' and ' : ', ' });
    }
    segments.push({ kind: 'value', text: name, variant: 'project' });
  }
  if (hidden > 0) {
    segments.push({ kind: 'text', text: ` and ${hidden} more` });
  }
  return segments;
};

type ProjectRunParams = {
  readonly mounted: ReadonlyArray<string>;
  readonly detached: ReadonlyArray<string>;
  readonly limit?: number;
};

export const sessionEventProjectRunLabel = ({
  mounted,
  detached,
  limit = TIMELINE_PROJECT_NAME_LIMIT,
}: ProjectRunParams): ReadonlyArray<TimelineLabelSegment> => {
  const mountedSegments: ReadonlyArray<TimelineLabelSegment> =
    mounted.length === 0
      ? []
      : [{ kind: 'text', text: 'Added ' }, ...projectListSegments({ names: mounted, limit })];
  const detachedSegments: ReadonlyArray<TimelineLabelSegment> =
    detached.length === 0
      ? []
      : [
          { kind: 'text', text: mounted.length === 0 ? 'Removed ' : ', removed ' },
          ...projectListSegments({ names: detached, limit }),
        ];
  return [...mountedSegments, ...detachedSegments];
};

export const segmentsToText = ({
  segments,
}: {
  readonly segments: ReadonlyArray<TimelineLabelSegment>;
}): string => segments.map((segment) => segment.text).join('');

export const sessionEventSecondary = ({ event }: TitleParams): string | null => {
  const { payload } = event;
  if (event.kind === 'project_detached') {
    if (payload?.kept !== true) {
      return null;
    }
    return payload.reason ?? 'worktree kept on disk';
  }
  return null;
};
