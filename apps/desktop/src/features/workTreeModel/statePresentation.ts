import { Check, CheckCheck, Reply, SkipForward, type IconGlyph } from '@goodboy/ui/icons';
import type { Tone } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../shared/components/conceptIcons';
import type { ReviewCommentState } from '../resolve/reviewCommentState';
import type { RowState, RowStateReason } from './rowState';
import { rowStateSentence, rowStateShortSentence, rowStateTone } from './rowStateCopy';

export type StatePresentation = {
  readonly word: string;
  readonly short: string;
  readonly tone: Tone;
  readonly icon: IconGlyph | null;
};

const REVIEW_ICON: Record<ReviewCommentState, IconGlyph | null> = {
  new: null,
  drafting: null,
  needs: null,
  ready: null,
  edited: null,
  outdated: null,
  failed: null,
  accepted: Check,
  replied: Reply,
  skipped: SkipForward,
  pushed: CONCEPT_ICONS.push,
  resolved: CheckCheck,
};

const REASON_ICON: Record<RowStateReason['kind'], IconGlyph | null> = {
  ready: null,
  question: null,
  stepAsking: null,
  openQuestions: null,
  budget: null,
  failed: null,
  blocked: null,
  noArtifact: null,
  needsApproval: null,
  stepFailed: null,
  stepBlocked: null,
  orchestratorFailed: null,
  stopped: null,
  agentStopped: null,
  stepStopped: null,
  deciding: null,
  briefing: null,
  chatTurn: null,
  closed: CONCEPT_ICONS.runCancelled,
  retired: null,
  skipped: SkipForward,
  notFinished: null,
  didNotStart: null,
  without: null,
  paused: null,
  planReady: null,
  chained: null,
  awaitingFirstMessage: null,
  discarded: null,
  auto: null,
  job: null,
  review: null,
};

const iconOf = ({ reason }: { readonly reason: RowStateReason }): IconGlyph | null =>
  reason.kind === 'review' ? REVIEW_ICON[reason.state] : REASON_ICON[reason.kind];

export const statePresentationOf = ({
  state,
}: {
  readonly state: RowState;
}): StatePresentation | null => {
  const word = rowStateSentence({ state });
  if (word == null || state.reason == null) {
    return null;
  }
  return {
    word,
    short: rowStateShortSentence({ state }) ?? word,
    tone: rowStateTone({ state }),
    icon: iconOf({ reason: state.reason }),
  };
};
