import type { IntegrationGlyphProvider } from '../../../shared/components/IntegrationGlyph';
import type { InboxKind } from '../../inbox/types';
import type { ToolUse } from '../../../store/slices/integrations/toolUses';

export type ToolUseSource =
  | { readonly kind: 'tasks'; readonly use: ToolUse; readonly inboxKind: InboxKind }
  | { readonly kind: 'channels' };

export type ToolUseRowModel = {
  readonly key: string;
  readonly label: string;
  readonly source: ToolUseSource;
};

type Params = {
  readonly tool: IntegrationGlyphProvider;
};

const ISSUES_ROW: ToolUseRowModel = {
  key: 'issues',
  label: 'Issues in Tasks',
  source: { kind: 'tasks', use: 'issues', inboxKind: 'issue' },
};

const TOOL_USE_ROWS: Readonly<Record<IntegrationGlyphProvider, ReadonlyArray<ToolUseRowModel>>> = {
  github: [
    {
      key: 'pullRequests',
      label: 'Your pull requests',
      source: { kind: 'tasks', use: 'pullRequests', inboxKind: 'pr' },
    },
    {
      key: 'reviews',
      label: 'Reviews waiting on you',
      source: { kind: 'tasks', use: 'reviews', inboxKind: 'pr' },
    },
    ISSUES_ROW,
  ],
  gitlab: [
    {
      key: 'mergeRequests',
      label: 'Merge requests',
      source: { kind: 'tasks', use: 'mergeRequests', inboxKind: 'mr' },
    },
    ISSUES_ROW,
  ],
  bitbucket: [
    {
      key: 'pullRequests',
      label: 'Pull requests',
      source: { kind: 'tasks', use: 'pullRequests', inboxKind: 'pr' },
    },
  ],
  linear: [ISSUES_ROW],
  jira: [ISSUES_ROW],
  sentry: [
    {
      ...ISSUES_ROW,
      source: { kind: 'tasks', use: 'issues', inboxKind: 'error' },
    },
  ],
  slack: [
    {
      key: 'channels',
      label: 'Followed channels',
      source: { kind: 'channels' },
    },
    {
      key: 'threads',
      label: 'Threads in Tasks',
      source: { kind: 'tasks', use: 'threads', inboxKind: 'thread' },
    },
  ],
};

export const toolUseRowsOf = ({ tool }: Params): ReadonlyArray<ToolUseRowModel> =>
  TOOL_USE_ROWS[tool];
