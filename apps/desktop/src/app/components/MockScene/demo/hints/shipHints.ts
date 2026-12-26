import type { AppStore } from '../../../../../store/store';
import { STORY_COMMENT_BOX, STORY_LINE } from '../../scenes/story/storyCommentBox';
import { STORY_REVIEW } from '../../scenes/story/storyContent';
import { STORY_REVIEW_SESSION_ID } from '../../scenes/story/storyReviewSeed';
import { always } from './always';
import type { BlockParams, DemoHint } from './demoHintTypes';
import { hasElement } from './hasElement';
import { isOtherControl } from './isOtherControl';

type RootParams = {
  readonly root: Document;
};

type StateParams = {
  readonly state: AppStore;
};

const FIX_NOW = 'button[data-comment-now]:not([disabled])';
const APPLY_FIX = 'button[data-thread-verb="apply"]';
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

const hasReadyFix = ({ state }: StateParams): boolean =>
  itemsOf({ state }).some((entry) => entry.thread.stage === 'proposed');

const isAgentAtWork = ({ state }: StateParams): boolean =>
  itemsOf({ state }).some((entry) => entry.thread.stage === 'working');

const isCommentWritten = ({ root }: RootParams): boolean =>
  root.querySelector<HTMLTextAreaElement>(STORY_COMMENT_BOX)?.value === STORY_REVIEW.comment;

const acceptedOf = ({ state }: StateParams): number =>
  itemsOf({ state }).filter((entry) => entry.item.approvalState === 'accepted').length;

const requestOf = ({ state }: StateParams) =>
  state.sessionGithub[STORY_REVIEW_SESSION_ID]?.pr ?? null;

const isMerged = ({ state }: StateParams): boolean => requestOf({ state })?.state === 'merged';

const isArmed = ({ state }: StateParams): boolean => requestOf({ state })?.isAutoMerge === true;

const isClean = ({ state }: StateParams): boolean =>
  Object.values(state.deletedBranches).some((deleted) => deleted.length > 0);

const isApproved = ({ state }: StateParams): boolean =>
  requestOf({ state })?.reviewDecision === 'approved';

export const SHIP_HINTS: ReadonlyArray<DemoHint> = [
  {
    id: 'pick-line',
    instruction: 'The pull request is open. Press line **29** to ask for a change.',
    working: [{ text: 'Writing your comment', when: always }],
    limitMs: 8000,
    beat: 0,
    isBlocked: isOtherControl,
    anchor: STORY_LINE,
    revealWhen: ({ root }) => hasElement({ root, selector: STORY_LINE }),
    doneWhen: isCommentWritten,
  },
  {
    id: 'fix-line',
    instruction: 'Press **Fix now**. An agent answers on that line.',
    working: [
      { text: 'Your comment is on the line', when: always },
      { text: 'An agent changes the code and tests it', when: isAgentAtWork },
    ],
    limitMs: 8000,
    beat: 0,
    isBlocked: isOtherControl,
    anchor: FIX_NOW,
    revealWhen: ({ root }) => isCommentWritten({ root }) && hasElement({ root, selector: FIX_NOW }),
    doneWhen: hasReadyFix,
  },
  {
    id: 'fix-apply',
    instruction: 'These are the lines it adds. Press **Apply**.',
    working: [{ text: 'The fix goes on your branch', when: always }],
    limitMs: 8000,
    beat: 0,
    isBlocked: isApplyBlocked,
    anchor: APPLY_FIX,
    revealWhen: ({ root }) => hasElement({ root, selector: APPLY_FIX }),
    doneWhen: ({ state, start }) => acceptedOf({ state }) > acceptedOf({ state: start }),
  },
  {
    id: 'fix-push',
    instruction: 'Press **Push 1 commit**. nadia-p reviews it on GitHub.',
    working: [
      { text: 'The fix goes online', when: always },
      { text: 'Pushed, and nadia-p approves it', when: isApproved },
    ],
    limitMs: 8000,
    beat: 0,
    isBlocked: isOtherControl,
    anchor: PUSH,
    revealWhen: ({ root }) => hasElement({ root, selector: PUSH }),
    doneWhen: ({ root, state }) =>
      isApproved({ state }) && hasElement({ root, selector: AUTO_MERGE }),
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
