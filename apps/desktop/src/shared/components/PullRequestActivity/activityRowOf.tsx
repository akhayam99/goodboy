import type { ReactNode } from 'react';
import { MessageSquare, Pencil, GitPullRequestClosed } from '@goodboy/ui/icons';
import {
  ICON_SIZE,
  cn,
  tintClasses,
  type Tone,
  type WorkNodeMark,
  type WorkNodeState,
} from '@goodboy/ui';
import type { PullRequestNouns } from '@goodboy/types';
import { countNoun } from '../../utils/countNoun';
import type { ActivityItem } from './activityItem';
import { ActivityStateWord as Word } from './ActivityStateWord';
import { ActivityWho as Who } from './ActivityWho';
import { pushLineOf } from './pushLineOf';

type RowComment = {
  readonly text: string;
};

export type ActivityLead =
  | {
      readonly kind: 'person';
      readonly login: string | null;
      readonly avatarUrl: string | null;
      readonly isBot: boolean;
    }
  | {
      readonly kind: 'node';
      readonly state: WorkNodeState;
      readonly label: string;
      readonly mark: WorkNodeMark;
    };

export type ActivityRow = {
  readonly lead: ActivityLead;
  readonly line: ReactNode;
  readonly comments: ReadonlyArray<RowComment>;
  readonly notes?: ReadonlyArray<string>;
  readonly open: { readonly label: string; readonly run: () => void } | null;
};

type Params = {
  readonly item: ActivityItem;
  readonly nouns: PullRequestNouns;
  readonly baseBranch: string;
  readonly onOpenComments: () => void;
  readonly onOpenChecks: () => void;
};

const GLYPH_SIZE = ICON_SIZE.row;

const DOT: WorkNodeMark = { kind: 'dot' };

type GlyphLeadParams = {
  readonly label: string;
  readonly glyph: ReactNode;
};

const glyphLeadOf = ({ label, glyph }: GlyphLeadParams): ActivityLead => ({
  kind: 'node',
  state: 'marker',
  label,
  mark: { kind: 'glyph', glyph },
});

type CommentsLeadParams = {
  readonly item: Extract<ActivityItem, { kind: 'comments' }>;
};

const commentsLeadOf = ({ item }: CommentsLeadParams): ActivityLead =>
  item.needYou > 0
    ? { kind: 'node', state: 'alert', label: 'Needs you', mark: DOT }
    : glyphLeadOf({ label: 'Comments', glyph: <MessageSquare size={GLYPH_SIZE} aria-hidden /> });

type ChecksLeadParams = {
  readonly item: Extract<ActivityItem, { kind: 'checks' }>;
};

const checksLeadOf = ({ item }: ChecksLeadParams): ActivityLead => {
  if (item.isFailing) {
    return { kind: 'node', state: 'failed', label: 'Checks failing', mark: DOT };
  }
  if (item.isRunning) {
    return { kind: 'node', state: 'running', label: 'Checks running', mark: DOT };
  }
  if (item.isSkipped) {
    return { kind: 'node', state: 'skipped', label: 'Checks skipped', mark: DOT };
  }
  return { kind: 'node', state: 'done', label: 'Checks passed', mark: DOT };
};

const checksToneOf = ({ item }: ChecksLeadParams): Tone => {
  if (item.isFailing) {
    return 'danger';
  }
  if (item.isRunning) {
    return 'info';
  }
  return item.isSkipped ? 'neutral' : 'success';
};

type CommentsWordParams = {
  readonly item: Extract<ActivityItem, { kind: 'comments' }>;
};

const commentsLine = ({ item }: CommentsWordParams): string => {
  if (item.open === 0) {
    return 'Every comment on a file is resolved';
  }
  const open = `${countNoun({ count: item.open, one: 'open comment' })} on files`;
  if (item.needYou === 0) {
    return open;
  }
  return `${open}, ${countNoun({ count: item.needYou, one: 'waits', many: 'wait' })} for you`;
};

type PersonParams = {
  readonly login: string | null;
  readonly avatarUrl: string | null | undefined;
  readonly isBot?: boolean;
};

const personLeadOf = ({ login, avatarUrl, isBot = false }: PersonParams): ActivityLead => ({
  kind: 'person',
  login,
  avatarUrl: avatarUrl ?? null,
  isBot,
});

export const activityRowOf = ({
  item,
  nouns,
  baseBranch,
  onOpenComments,
  onOpenChecks,
}: Params): ActivityRow => {
  switch (item.kind) {
    case 'opened':
      return {
        lead: personLeadOf({ login: item.who, avatarUrl: item.avatarUrl }),
        line: (
          <>
            <Who login={item.who} /> opened this {item.isDraft ? 'draft ' : ''}
            {nouns.long}
          </>
        ),
        comments: [],
        open: null,
      };
    case 'push':
      return {
        lead: personLeadOf({ login: item.who, avatarUrl: item.avatarUrl }),
        line: (
          <>
            <Who login={item.who} /> {pushLineOf({ item })}
          </>
        ),
        comments: [],
        open: null,
      };
    case 'review':
      return {
        lead: personLeadOf({
          login: item.who,
          avatarUrl: item.avatarUrl,
          isBot: item.isBot === true,
        }),
        line: (
          <>
            <Who login={item.who} />{' '}
            {item.verdict === 'approved' ? (
              <Word tone="success">approved</Word>
            ) : item.verdict === 'changes_requested' ? (
              <Word tone="warning">asked for changes</Word>
            ) : (
              'commented'
            )}
          </>
        ),
        comments: item.text === '' ? [] : [{ text: item.text }],
        open: null,
      };
    case 'bot':
      return {
        lead: personLeadOf({ login: item.who, avatarUrl: item.avatarUrl, isBot: true }),
        line: (
          <>
            <Who login={item.who} /> left{' '}
            {countNoun({ count: item.count, one: 'comment', many: 'comments' })}
            {item.tone === 'neutral' ? null : (
              <span data-bot-tone={item.tone} className={cn(tintClasses(item.tone).text)}>
                {' '}
                · {item.word}
              </span>
            )}
          </>
        ),
        comments: [],
        notes: item.notes,
        open: null,
      };
    case 'comments':
      return {
        lead: commentsLeadOf({ item }),
        line: <Word tone={item.needYou > 0 ? 'warning' : 'neutral'}>{commentsLine({ item })}</Word>,
        comments: [],
        open: { label: 'Open comments', run: onOpenComments },
      };
    case 'checks':
      return {
        lead: checksLeadOf({ item }),
        line: <Word tone={checksToneOf({ item })}>{item.text}</Word>,
        comments: [],
        open: { label: 'Open checks', run: onOpenChecks },
      };
    case 'edit':
      return {
        lead: glyphLeadOf({ label: 'Edit', glyph: <Pencil size={GLYPH_SIZE} aria-hidden /> }),
        line: (
          <>
            <Who login="You" /> edited the {item.what}
          </>
        ),
        comments: [],
        open: null,
      };
    case 'merged':
      return {
        lead: personLeadOf({ login: item.who, avatarUrl: item.avatarUrl }),
        line: (
          <>
            <Who login={item.who} /> <Word tone="merged">merged</Word> this {nouns.long} into{' '}
            <span className="text-code">{baseBranch}</span>
          </>
        ),
        comments: [],
        open: null,
      };
    case 'closed':
      return {
        lead: glyphLeadOf({
          label: 'Closed',
          glyph: <GitPullRequestClosed size={GLYPH_SIZE} aria-hidden className="text-danger" />,
        }),
        line: (
          <>
            This {nouns.long} was <Word tone="danger">closed</Word>
          </>
        ),
        comments: [],
        open: null,
      };
    default: {
      const unreachable: never = item;
      return unreachable;
    }
  }
};
