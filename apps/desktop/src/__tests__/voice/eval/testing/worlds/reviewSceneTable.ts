import type { ResolveVerdictKind } from '@goodboy/types';
import type { ReviewThreadKind } from './reviewThreadKinds';

export type ReviewRunPhase = 'working' | 'finished' | 'joinable';

export type ReviewGitKind = 'onOrigin' | 'replied' | 'elsewhere' | 'missing';

export type ReviewScene = {
  readonly kind: ReviewThreadKind;
  readonly git?: ReviewGitKind;
  readonly verdict?: ResolveVerdictKind;
  readonly run?: ReviewRunPhase;
  readonly isNote?: boolean;
  readonly isSourceChanged?: boolean;
};

export const REVIEW_SCENES: Readonly<Record<string, ReviewScene>> = {
  'reviewComment.openInDiff': { kind: 'ready' },
  'reviewComment.transcript': { kind: 'ready' },
  'reviewComment.openOnGithub': { kind: 'ready' },
  'reviewComment.resolve': { kind: 'new', git: 'onOrigin' },
  'reviewComment.recheck': { kind: 'ready', git: 'missing' },
  'reviewComment.fixAgain': { kind: 'ready', git: 'missing' },
  'reviewComment.addHint': { kind: 'ready', git: 'missing', verdict: 'refix' },
  'reviewComment.fixAnyway': { kind: 'new', git: 'elsewhere' },
  'reviewComment.openCommit': { kind: 'new', git: 'elsewhere' },
  'reviewComment.answer': { kind: 'needs' },
  'reviewComment.accept': { kind: 'ready' },
  'reviewComment.keepDraft': { kind: 'ready', isSourceChanged: true },
  'reviewComment.edit': { kind: 'ready' },
  'reviewComment.anotherModel': { kind: 'failed' },
  'reviewComment.editReply': { kind: 'ready' },
  'reviewComment.rewriteReply': { kind: 'replyOnly' },
  'reviewComment.replyOnly': { kind: 'ready' },
  'reviewComment.postReplyNow': { kind: 'replied' },
  'reviewComment.reply': { kind: 'new' },
  'reviewComment.skip': { kind: 'new' },
  'reviewComment.undo': { kind: 'skipped' },
  'reviewComment.stop': { kind: 'drafting' },
  'reviewComment.resolveNoReply': { kind: 'new' },
  'reviewComment.openRun': { kind: 'new', run: 'working' },
  'reviewComment.startRun': { kind: 'new' },
  'reviewComment.retryFix': { kind: 'needsRun' },
  'reviewComment.startOver': { kind: 'needsRun' },
  'reviewComment.draft': { kind: 'new' },
  'reviewComment.addToRun': { kind: 'new', run: 'joinable' },
  'reviewComment.resolveRunNote': { kind: 'new', run: 'finished', isNote: true },
  'reviewComment.replyFromRun': { kind: 'new', run: 'finished' },
  'reviewComment.reopenRunNote': { kind: 'closed', run: 'finished', isNote: true },
  'reviewComment.keepOpen': { kind: 'new', run: 'finished' },
  'reviewComment.sendChangeToRun': { kind: 'new', run: 'working', isSourceChanged: true },
  'reviewComment.keepRunAsIs': { kind: 'new', run: 'working', isSourceChanged: true },
};
