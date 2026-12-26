import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { onDemandActions } from './onDemandActions';
import { isReportedError } from './slices/notifications/reportedError';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from './storyHarness';

vi.mock('@tauri-apps/api/core', async () => (await import('./storyHarness')).tauriCoreModuleMock());
vi.mock('@tauri-apps/api/event', async () =>
  (await import('./storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('./storyHarness')).dbModuleMock());
vi.mock('../shared/lib/db', async () => (await import('./storyHarness')).dbLibModuleMock());

let store: StoryStore;
const reportError = vi.fn();

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  reportError.mockReset();
  store.setState({ reportError });
});

afterEach(() => {
  vi.restoreAllMocks();
});

const TITLE = "Couldn't change this branch";

describe('actions whose code loads at the first press', () => {
  it('loads once, on the first press, and hands over what was asked', async () => {
    const rename = vi.fn(async ({ name }: { readonly name: string }) => `now ${name}`);
    const load = vi.fn(async () => ({ rename }));
    const later = onDemandActions({ get: store.getState, title: TITLE, load });
    const press = later((actions) => actions.rename);
    expect(load).not.toHaveBeenCalled();

    const answers = await Promise.all([press({ name: 'hl/one' }), press({ name: 'hl/two' })]);

    expect(answers).toEqual(['now hl/one', 'now hl/two']);
    expect(load).toHaveBeenCalledTimes(1);
    expect(reportError).not.toHaveBeenCalled();
  });

  it('starts at once after the first load, so a mark such as busy is set in the same tick', async () => {
    const started: Array<string> = [];
    const later = onDemandActions({
      get: store.getState,
      title: TITLE,
      load: async () => ({
        run: async ({ name }: { readonly name: string }): Promise<void> => {
          started.push(name);
        },
      }),
    });
    const press = later((actions) => actions.run);
    await press({ name: 'first' });

    void press({ name: 'second' });

    expect(started).toEqual(['first', 'second']);
  });

  it('says which action failed when its code does not load, and the next press tries again', async () => {
    const run = vi.fn(async () => 'done');
    const load = vi
      .fn(async () => ({ run }))
      .mockRejectedValueOnce(new TypeError('Importing a module script failed.'));
    const later = onDemandActions({ get: store.getState, title: TITLE, load });
    const press = later((actions) => actions.run);

    const failure = await press().catch((error: unknown) => error);

    expect(isReportedError(failure)).toBe(true);

    expect(run).not.toHaveBeenCalled();
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: TITLE, error: expect.any(Error) }),
    );
    await expect(press()).resolves.toBe('done');
  });

  it('leaves nothing unhandled when nobody waits for a press whose code did not load', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    const later = onDemandActions({
      get: store.getState,
      title: TITLE,
      load: async (): Promise<{ readonly run: () => Promise<void> }> => {
        throw new TypeError('Importing a module script failed.');
      },
    });

    void later((actions) => actions.run)();
    await vi.waitFor(() => expect(reportError).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    process.off('unhandledRejection', unhandled);

    expect(unhandled).not.toHaveBeenCalled();
  });

  it('leaves an error of the action itself to the action', async () => {
    const later = onDemandActions({
      get: store.getState,
      title: TITLE,
      load: async () => ({
        run: async (): Promise<void> => {
          throw new Error('origin moved');
        },
      }),
    });

    await expect(later((actions) => actions.run)()).rejects.toThrow('origin moved');

    expect(reportError).not.toHaveBeenCalled();
  });
});
