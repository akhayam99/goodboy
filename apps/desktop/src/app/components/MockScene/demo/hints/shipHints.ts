import type { AppStore } from '../../../../../store/store';
import { STORY_REVIEW_SESSION_ID } from '../../scenes/story/storyReviewSeed';
import { always } from './always';
import type { BlockParams, DemoHint } from './demoHintTypes';
import { hasElement } from './hasElement';
import { isOtherControl } from './isOtherControl';

type StateParams = {
  readonly state: AppStore;
};

const START_FIX = 'button[data-branch-primary="step.fixComments"]';
const APPLY_FIX = 'button[data-review-verb="reviewComment.accept"]';
const HEADER_APPLY = 'button[data-branch-primary="step.apply"]';
const PUSH = 'button[data-branch-primary="review.push"], button[data-branch-primary="diff.push"]';
const AUTO_MERGE = 'button[data-branch-secondary="pullRequest.mergeWhenGreen"]';
const DELETE = '[data-demo-anchor="delete-folder"]:not([disabled])';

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

const requestOf = ({ state }: StateParams) =>
  state.sessionGithub[STORY_REVIEW_SESSION_ID]?.pr ?? null;

const isMerged = ({ state }: StateParams): boolean => requestOf({ state })?.state === 'merged';

const isArmed = ({ state }: StateParams): boolean => requestOf({ state })?.isAutoMerge === true;

const isClean = ({ state }: StateParams): boolean =>
  Object.values(state.deletedBranches).some((deleted) => deleted.length > 0);

const hasClosedThread = ({ state }: StateParams): boolean =>
  itemsOf({ state }).some((entry) => entry.thread.state === 'closed');

export const SHIP_HINTS: ReadonlyArray<DemoHint> = [
  {
    id: 'fix-start',
    instruction: 'nadia-p asked for a test on your pull request. Press **Fix 1 comment**.',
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
    instruction: 'Press **Push 1 commit**. Your reply goes with it.',
    working: [
      { text: 'The fix goes online with your reply', when: always },
      { text: 'Pushed, and nadia-p approves it', when: hasClosedThread },
    ],
    limitMs: 8000,
    beat: 0,
    isBlocked: isOtherControl,
    anchor: PUSH,
    revealWhen: ({ root }) => hasElement({ root, selector: PUSH }),
    doneWhen: ({ root, state }) =>
      hasClosedThread({ state }) && hasElement({ root, selector: AUTO_MERGE }),
  },
  {
    id: 'merge',
    instruction: 'Press **Merge when checks pass**.',
    working: [
      { text: 'It merges when the last check passes', when: always },
      { text: 'Auto-merge is on', when: isArmed },
      { text: 'Pull request #318 is merged', when: isMerged },
    ],
    limitMs: 8000,
    beat: 0,
    isBlocked: isOtherControl,
    anchor: AUTO_MERGE,
    revealWhen: ({ root }) => hasElement({ root, selector: AUTO_MERGE }),
    doneWhen: ({ root, state }) => isMerged({ state }) && hasElement({ root, selector: DELETE }),
  },
  {
    id: 'clean-up',
    instruction: 'All is in main. Press **Delete folder and branch**.',
    working: [
      { text: 'Deleting on this Mac only', when: always },
      { text: 'Merged, and your Mac is clean', when: isClean },
    ],
    limitMs: 8000,
    dwellMs: 2400,
    beat: 0,
    isBlocked: isOtherControl,
    anchor: DELETE,
    revealWhen: ({ root }) => hasElement({ root, selector: DELETE }),
    doneWhen: isClean,
  },
];
