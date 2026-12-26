// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { STORY_REVIEW } from '../../scenes/story/storyContent';
import { SHIP_HINTS } from '../hints/shipHints';
import { createHintEngine } from './createHintEngine';
import type { DemoHintReport } from './demoProtocol';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const HEADER_RECT = new DOMRect(500, 20, 90, 28);
const LINE_RECT = new DOMRect(500, 500, 90, 28);
const OTHER_RECT = new DOMRect(0, 0, 1000, 700);

beforeEach(async () => {
  await resetStoryStore();
  document.body.innerHTML = '';
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'Date', 'requestAnimationFrame', 'cancelAnimationFrame'],
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rectOf(
    this: Element,
  ) {
    if (this.matches('[data-branch-primary], [data-branch-secondary]')) {
      return HEADER_RECT;
    }
    if (this.matches('[data-thread-verb]')) {
      return LINE_RECT;
    }
    return OTHER_RECT;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type StartParams = {
  readonly settledIds: ReadonlyArray<string>;
};

const start = ({ settledIds }: StartParams) => {
  const reports: DemoHintReport[] = [];
  const engine = createHintEngine({
    store,
    view: window,
    generation: () => 0,
    hintsOf: ({ chapterId }) => (chapterId === 'ship' ? SHIP_HINTS : []),
    onReport: ({ report }) => reports.push(report),
  });
  engine.setTrack({ chapterId: 'ship', settledIds, isGuarding: true });
  const lastAnchor = () =>
    reports.filter((report) => report.type === 'anchor' && report.hintId !== null).at(-1);
  const blocked = (): ReadonlyArray<string> =>
    reports.flatMap((report) => (report.type === 'blocked' ? [report.hintId] : []));
  return { engine, lastAnchor, blocked };
};

const elapse = async (): Promise<void> => {
  await Promise.resolve();
  vi.advanceTimersByTime(40);
};

type ClickParams = {
  readonly selector: string;
};

const visitorClick = ({ selector }: ClickParams): boolean => {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'isTrusted', { value: true });
  document.querySelector(selector)?.dispatchEvent(event);
  return event.defaultPrevented;
};

const BRANCH_PAGE = `
  <button type="button" data-branch-primary="step.apply">Apply fix</button>
  <button type="button" data-thread-verb="apply">Apply</button>
  <button type="button" id="other">Other</button>
`;

describe('the ship hints on the real branch page', () => {
  it('lights Push once the fix is a commit', async () => {
    document.body.innerHTML =
      '<button type="button" data-branch-primary="review.push">Push 1 commit</button>';
    const { engine, lastAnchor } = start({ settledIds: ['pick-line', 'fix-line', 'fix-apply'] });
    await elapse();
    expect(lastAnchor()).toMatchObject({ hintId: 'fix-push' });
    engine.dispose();
  });

  it('lets the visitor press Push and blocks every other control meanwhile', async () => {
    document.body.innerHTML = `
      <button type="button" data-branch-primary="review.push">Push 1 commit</button>
      <button type="button" id="other">Other</button>
    `;
    const { engine, blocked } = start({ settledIds: ['pick-line', 'fix-line', 'fix-apply'] });
    await elapse();
    expect(visitorClick({ selector: '[data-branch-primary]' })).toBe(false);
    expect(visitorClick({ selector: '#other' })).toBe(true);
    await elapse();
    expect(blocked()).toEqual(['fix-push']);
    engine.dispose();
  });

  it('waits for the cleanup button to be pressable', async () => {
    document.body.innerHTML =
      '<button type="button" data-demo-anchor="delete-folder" disabled>Delete</button>';
    const { engine, lastAnchor } = start({
      settledIds: ['pick-line', 'fix-line', 'fix-apply', 'fix-push', 'merge'],
    });
    await elapse();
    expect(lastAnchor()).toBeUndefined();
    engine.dispose();
  });

  it('points Apply at the fix on its line, not at the one in the header', async () => {
    document.body.innerHTML = BRANCH_PAGE;
    const { engine, lastAnchor } = start({ settledIds: ['pick-line', 'fix-line'] });
    await elapse();
    expect(lastAnchor()).toMatchObject({ hintId: 'fix-apply', rect: { y: LINE_RECT.y } });
    engine.dispose();
  });

  it('shows Fix now only when the whole comment stands in the box', async () => {
    document.body.innerHTML = `
      <div data-file-path="${STORY_REVIEW.path}">
        <div data-slot="comment-composer">
          <textarea aria-label="Comment on line ${STORY_REVIEW.line}"></textarea>
          <button type="button" data-comment-now="">Fix now</button>
        </div>
      </div>
    `;
    const { engine, lastAnchor } = start({ settledIds: ['pick-line'] });
    await elapse();
    expect(lastAnchor()).toBeUndefined();

    const box = document.querySelector('textarea');
    if (box === null) {
      throw new Error('no box');
    }
    box.value = STORY_REVIEW.comment;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(400);

    expect(lastAnchor()).toMatchObject({ hintId: 'fix-line' });
    engine.dispose();
  });

  it('accepts a press on either Apply fix and blocks any other control', async () => {
    document.body.innerHTML = BRANCH_PAGE;
    const { engine, blocked } = start({ settledIds: ['pick-line', 'fix-line'] });
    await elapse();
    expect(visitorClick({ selector: '[data-branch-primary]' })).toBe(false);
    expect(visitorClick({ selector: '[data-thread-verb]' })).toBe(false);
    expect(blocked()).toEqual([]);
    expect(visitorClick({ selector: '#other' })).toBe(true);
    await elapse();
    expect(blocked()).toEqual(['fix-apply']);
    engine.dispose();
  });
});
