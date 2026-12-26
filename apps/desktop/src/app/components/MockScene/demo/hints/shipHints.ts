import type { AppStore } from '../../../../../store/store';
import { STORY_REVIEW_SESSION_ID } from '../../scenes/story/storyReviewSeed';
import { always } from './always';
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
    instruction: 'nadia-p asked for a test on your pull request. Press **Start fix**.',
    working: [{ text: 'An agent writes the test and a reply', when: always }],
    limitMs: 8000,
    beat: 0,
    isBlocked: isOtherControl,
    anchor: START_FIX,
    revealWhen: ({ root }) => hasElement({ root, selector: START_FIX }),
    doneWhen: hasDraftedReply,
  },
  {
    id: 'fix-apply',
    instruction: 'Press **Apply fix** to accept the test and the reply.',
    working: [{ text: 'The fix goes on your branch', when: always }],
    limitMs: 8000,
    beat: 0,
    isBlocked: isApplyBlocked,
    anchor: ({ root }) => (hasElement({ root, selector: HEADER_APPLY }) ? HEADER_APPLY : APPLY_FIX),
    revealWhen: ({ root }) =>
      hasElement({ root, selector: HEADER_APPLY }) || hasElement({ root, selector: APPLY_FIX }),
    doneWhen: ({ state, start }) => acceptedOf({ state }) > acceptedOf({ state: start }),
  },
  {
    id: 'fix-push',
    instruction: 'Press **Force push** to publish your fix, rebased on main with a backup kept.',
    working: [
      { text: 'The branch goes online with your reply', when: always },
      { text: 'Pushed, and nadia-p has the reply', when: hasClosedThread },
    ],
    limitMs: 8000,
    dwellMs: 2400,
    beat: 0,
    isBlocked: isOtherControl,
    anchor: CONFIRM,
    revealWhen: ({ root }) => hasElement({ root, selector: CONFIRM }),
    doneWhen: hasClosedThread,
  },
];
