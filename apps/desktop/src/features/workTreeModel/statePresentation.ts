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
  edited: null,
  ready: null,
  outdated: null,
  failed: null,
  accepted: Check,
  replied: Reply,
  skipped: SkipForward,
  pushed: CONCEPT_ICONS.push,
  resolved: CheckCheck,
};

const REASON_ICON: Record<RowStateReason['kind'], IconGlyph | null> = {
  question: null,
  openQuestions: null,
  failed: null,
  blocked: null,
  noArtifact: null,
  needsApproval: null,
  stopped: null,
  agentStopped: null,
  closed: CONCEPT_ICONS.runCancelled,
  saved: null,
  skipped: SkipForward,
  notFinished: null,
  didNotStart: null,
  awaitingFirstMessage: null,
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
