import { Eye, Hammer } from '@goodboy/ui/icons';
import type { IconGlyph } from '@goodboy/ui/icons';
import type { Tone } from '@goodboy/ui';
import type { SessionAttentionReason, SessionStage, SessionStageInfo } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../shared/components/conceptIcons';
import { couldntFixWords, needsYouWords, pushFailedWords } from '../resolve/notes/attentionWords';
import { NAMES } from '../../shared/utils/names';
import { lowerFirst } from '../../shared/utils/lowerFirst';
import { PULL_REQUEST_PRESENTATION } from '../../shared/utils/pullRequestPresentation';
import type { StatePresentation } from '../../shared/utils/statePresentation';
import { WORK_STATE_TONE } from '../../shared/utils/workStateTone';

export type AttentionMark = '!' | '?' | 'approval' | 'queue' | 'approved' | 'none';

type AttentionEntry = {
  readonly icon: keyof typeof CONCEPT_ICONS;
  readonly tone: Tone;
  readonly mark: AttentionMark;
  readonly words: string;
  readonly reason: string;
  readonly isBlocking: boolean;
};

type EntryParams = Pick<AttentionEntry, 'icon' | 'tone' | 'mark' | 'words'> &
  Partial<Pick<AttentionEntry, 'isBlocking'>>;

const entryOf = ({ icon, tone, mark, words, isBlocking = false }: EntryParams): AttentionEntry => ({
  icon,
  tone,
  mark,
  words,
  reason: words,
  isBlocking,
});

export const ATTENTION_REASON_META: Record<SessionAttentionReason, AttentionEntry> = {
  'agent-error': entryOf({
    icon: 'errors',
    tone: 'danger',
    mark: '!',
    words: 'An agent failed',
    isBlocking: true,
  }),
  'push-failed': entryOf({
    icon: 'review',
    tone: 'danger',
    mark: '!',
    words: "1 comment didn't go out",
    isBlocking: true,
  }),
  'ci-failed': entryOf({
    icon: 'checks',
    tone: 'danger',
    mark: '!',
    words: 'Checks failed',
    isBlocking: true,
  }),
  'open-question': entryOf({
    icon: 'questions',
    tone: 'warning',
    mark: '?',
    words: '1 question for you',
    isBlocking: true,
  }),
  'fix-needs-you': entryOf({
    icon: 'review',
    tone: 'warning',
    mark: '?',
    words: '1 comment needs you',
  }),
  'needs-approval': entryOf({
    icon: 'approval',
    tone: 'warning',
    mark: 'approval',
    words: NAMES.waitingForPermission,
    isBlocking: true,
  }),
  'plan-approval': entryOf({
    icon: 'plan',
    tone: 'warning',
    mark: 'approval',
    words: NAMES.needsApproval,
    isBlocking: true,
  }),
  'changes-requested': entryOf({
    icon: 'review',
    tone: 'warning',
    mark: '!',
    words: 'Changes requested',
  }),
  'fix-couldnt-fix': entryOf({
    icon: 'review',
    tone: 'warning',
    mark: '!',
    words: '1 comment failed',
  }),
  'pr-queued': entryOf({
    icon: 'merge',
    tone: WORK_STATE_TONE.queued,
    mark: 'queue',
    words: NAMES.inMergeQueue,
  }),
  'pr-approved': entryOf({
    icon: 'pr',
    tone: 'success',
    mark: 'approved',
    words: 'Ready to merge',
  }),
  'unread-reply': entryOf({ icon: 'message', tone: 'info', mark: 'none', words: 'New reply' }),
  'run-stopped': entryOf({
    icon: 'runFailed',
    tone: 'danger',
    mark: '!',
    words: NAMES.failed,
  }),
  'run-paused-at-limit': entryOf({
    icon: 'budget',
    tone: 'warning',
    mark: '!',
    words: 'A run paused at its limit',
  }),
  'run-waits-for-go': entryOf({
    icon: 'runStopped',
    tone: 'warning',
    mark: 'approval',
    words: 'Step is ready',
  }),
  'auto-needs-you': entryOf({
    icon: 'auto',
    tone: 'warning',
    mark: 'approval',
    words: `${NAMES.lead} needs you`,
  }),
  'slack-reply-waiting': entryOf({
    icon: 'slack',
    tone: 'warning',
    mark: 'approval',
    words: 'A Slack reply needs approval',
  }),
  'browser-ask': entryOf({
    icon: 'browser',
    tone: 'warning',
    mark: 'approval',
    words: 'A browser tab needs you',
    isBlocking: true,
  }),
};

type LoudParams = {
  readonly reason: SessionAttentionReason;
};

export const isLoudReason = ({ reason }: LoudParams): boolean => {
  const { tone } = ATTENTION_REASON_META[reason];
  return tone === 'warning' || tone === 'danger';
};

type AttentionCounts = Pick<
  SessionStageInfo,
  | 'openQuestionCount'
  | 'unsentAnswerCount'
  | 'fixNeedsYouCount'
  | 'fixCouldntFixCount'
  | 'pushFailedCount'
  | 'noteNeedsYouCount'
  | 'noteCouldntFixCount'
  | 'unreadCount'
  | 'unreadFrom'
>;

type WordsParams = {
  readonly reason: SessionAttentionReason;
  readonly counts?: AttentionCounts;
};

const countOf = ({ count }: { readonly count: number | undefined }): number =>
  Math.max(count ?? 1, 1);

const fixCountsOf = ({
  comments,
  notes,
}: {
  readonly comments: number | undefined;
  readonly notes: number | undefined;
}): { readonly comments: number; readonly notes: number } =>
  (notes ?? 0) > 0
    ? { comments: comments ?? 0, notes: notes ?? 0 }
    : { comments: countOf({ count: comments }), notes: 0 };

type UnreadParams = {
  readonly counts: AttentionCounts;
};

const unreadWordsOf = ({ counts }: UnreadParams): string => {
  const { words } = ATTENTION_REASON_META['unread-reply'];
  const count = counts.unreadCount ?? 1;
  if (count > 1) {
    return `${count} new replies`;
  }
  return counts.unreadFrom === undefined ? words : `${words} from ${counts.unreadFrom}`;
};

export const attentionWordsOf = ({ reason, counts = {} }: WordsParams): string => {
  if (reason === 'open-question') {
    const unsent = counts.unsentAnswerCount ?? 0;
    if (unsent > 0 && unsent >= (counts.openQuestionCount ?? 0)) {
      return "Your answer isn't sent yet";
    }
    const count = countOf({ count: (counts.openQuestionCount ?? 1) - unsent });
    return count === 1 ? '1 question for you' : `${count} questions for you`;
  }
  if (reason === 'fix-needs-you') {
    return needsYouWords(
      fixCountsOf({ comments: counts.fixNeedsYouCount, notes: counts.noteNeedsYouCount }),
    );
  }
  if (reason === 'fix-couldnt-fix') {
    return couldntFixWords(
      fixCountsOf({ comments: counts.fixCouldntFixCount, notes: counts.noteCouldntFixCount }),
    );
  }
  if (reason === 'push-failed') {
    return pushFailedWords({ count: countOf({ count: counts.pushFailedCount }) });
  }
  if (reason === 'unread-reply') {
    return unreadWordsOf({ counts });
  }
  return ATTENTION_REASON_META[reason].words;
};

export type AttentionLine = {
  readonly reason: SessionAttentionReason;
  readonly tone: Tone;
  readonly words: string;
};

type LinesParams = {
  readonly info: SessionStageInfo;
};

export const otherAttentionLinesOf = ({ info }: LinesParams): ReadonlyArray<AttentionLine> =>
  (info.otherReasons ?? []).map((reason) => ({
    reason,
    tone: ATTENTION_REASON_META[reason].tone,
    words: attentionWordsOf({ reason, counts: info }),
  }));

type SessionStageEntry = {
  readonly label: string;
  readonly reason: string;
};

export const SESSION_STAGE_META: Record<SessionStage, SessionStageEntry> = {
  attention: {
    label: NAMES.needsYou.toLowerCase(),
    reason: 'Nothing moves until you act',
  },
  running: {
    label: NAMES.running.toLowerCase(),
    reason: 'An agent is running',
  },
  review: {
    label: NAMES.inReview.toLowerCase(),
    reason: 'The work is out for review',
  },
  building: {
    label: NAMES.building.toLowerCase(),
    reason: 'No agent working, nothing to review yet',
  },
  done: {
    label: NAMES.done.toLowerCase(),
    reason: 'Nothing left to do here',
  },
};

const SESSION_STAGE_ICON: Record<SessionStage, IconGlyph> = {
  attention: CONCEPT_ICONS.questions,
  running: CONCEPT_ICONS.stageRunning,
  review: Eye,
  building: Hammer,
  done: CONCEPT_ICONS.runDone,
};

export const STAGE_TONE: Record<SessionStage, Tone> = {
  attention: WORK_STATE_TONE['needs-you'],
  running: WORK_STATE_TONE.running,
  review: WORK_STATE_TONE['in-review'],
  building: WORK_STATE_TONE.idle,
  done: WORK_STATE_TONE.merged,
};

export const ARCHIVED_LANE: StatePresentation = {
  label: 'archive',
  reason: 'put away, still here if you need it back',
  tone: 'neutral',
  icon: CONCEPT_ICONS.archive,
};

type BucketParams = {
  readonly stage: SessionStage;
};

export const describeStageBucket = ({ stage }: BucketParams): StatePresentation => {
  const meta = SESSION_STAGE_META[stage];
  return {
    label: meta.label,
    reason: meta.reason,
    tone: STAGE_TONE[stage],
    icon: SESSION_STAGE_ICON[stage],
  };
};

export const describeSessionStage = ({
  stage,
  reason,
  attention,
  prState,
  ...counts
}: SessionStageInfo): StatePresentation => {
  const meta = SESSION_STAGE_META[stage];
  const given = reason === '' ? null : reason;

  if (attention !== null) {
    const attentionMeta = ATTENTION_REASON_META[attention];
    const isQuiet = stage === 'attention' && !isLoudReason({ reason: attention });
    return {
      label: isQuiet
        ? lowerFirst({ text: attentionWordsOf({ reason: attention, counts }) })
        : meta.label,
      reason: given ?? attentionMeta.reason,
      tone: attentionMeta.tone,
      icon: CONCEPT_ICONS[attentionMeta.icon],
    };
  }

  if (stage === 'done' && prState === 'closed') {
    const closed = PULL_REQUEST_PRESENTATION.closed;
    return {
      label: meta.label,
      reason: given ?? closed.reason,
      tone: closed.tone,
      icon: closed.icon,
    };
  }

  return {
    label: meta.label,
    reason: given ?? meta.reason,
    tone: STAGE_TONE[stage],
    icon: SESSION_STAGE_ICON[stage],
  };
};

type KnownParams = {
  readonly info: SessionStageInfo | undefined;
};

export const knownStageOf = ({ info }: KnownParams): StatePresentation =>
  info === undefined ? describeStageBucket({ stage: 'building' }) : describeSessionStage(info);
