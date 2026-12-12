import type { AppStore } from '../../../../../store/store';
import { STORY_REVIEW_SESSION_ID } from '../../scenes/story/storyReviewSeed';
import type { BlockParams, DemoHint } from './demoHintTypes';
import { hasElement } from './hasElement';
import { isOtherControl } from './isOtherControl';

type StateParams = {
  readonly state: AppStore;
};

const START_FIX = '[data-demo-anchor="resolve-start"]';
const APPLY_FIX = 'button[data-review-verb="reviewComment.accept"]';
const HEADER_APPLY = 'button[data-branch-primary="step.apply"]';
const CONFIRM = 'button[data-confirm-action="true"]';

const isApplyBlocked = ({ target }: BlockParams): boolean =>
  target.closest(HEADER_APPLY) === null &&
  target.closest(APPLY_FIX) === null &&
  isOtherControl({ target });

const itemsOf = ({ state }: StateParams) =>
  state.sessionResolveQueueItems[STORY_REVIEW_SESSION_ID] ?? [];

const hasDraftedReply = ({ state }: StateParams): boolean =>
  itemsOf({ state }).some(
    (entry) =>
      entry.thread.stage === 'proposed' && (entry.thread.replyDraft ?? '').trim().length > 0,
  );

const acceptedOf = ({ state }: StateParams): number =>
  itemsOf({ state }).filter((entry) => entry.item.approvalState === 'accepted').length;

const hasClosedThread = ({ state }: StateParams): boolean =>
  itemsOf({ state }).some((entry) => entry.thread.state === 'closed');

export const SHIP_HINTS: ReadonlyArray<DemoHint> = [
  {
    id: 'fix-start',
    label: 'Start review fix',
    copy: 'Start the review fix',
    progressCopy: 'The agent is fixing it',
    instruction: "Press **Start fix** to address nadia-p's request for a restart regression test.",
    progress: 'The agent is adding the test and drafting a reply to nadia-p.',
    result: "The agent wrote nadia-p's test and drafted a reply for you to review.",
    beat: 0,
    isBlocked: isOtherControl,
    anchor: START_FIX,
    revealWhen: ({ root }) => hasElement({ root, selector: START_FIX }),
    doneWhen: hasDraftedReply,
  },
  {
    id: 'fix-apply',
    label: 'Apply review fix',
    copy: 'Apply the reviewed fix',
    instruction: 'Press **Apply fix** to accept the test and the reply.',
    result: 'The test is in your branch, now rebasing on main with a backup.',
    beat: 0,
    isBlocked: isApplyBlocked,
    anchor: ({ root }) => (hasElement({ root, selector: HEADER_APPLY }) ? HEADER_APPLY : APPLY_FIX),
    revealWhen: ({ root }) =>
      hasElement({ root, selector: HEADER_APPLY }) || hasElement({ root, selector: APPLY_FIX }),
    doneWhen: ({ state, start }) => acceptedOf({ state }) > acceptedOf({ state: start }),
  },
  {
    id: 'fix-push',
    label: 'Push reviewed fix',
    copy: 'Confirm the push',
    progressCopy: 'Pushing and resolving the thread',
    instruction: 'Press **Force push** to publish your fix, rebased on main with a backup kept.',
    progress: "Pushing your branch and posting the reply on nadia-p's thread.",
    result: "The branch is pushed and nadia-p's thread is resolved.",
    beat: 0,
    isBlocked: isOtherControl,
    anchor: CONFIRM,
    revealWhen: ({ root }) => hasElement({ root, selector: CONFIRM }),
    doneWhen: hasClosedThread,
  },
];
