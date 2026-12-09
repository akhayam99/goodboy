// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import type { MonitorSnapshot } from '@goodboy/core/monitoring';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import { MonitoringDrawer } from './MonitoringDrawer';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const TAKEN_AT = 1_800_000_000_000;

const SNAPSHOT: MonitorSnapshot = {
  listeners: [{ port: 5005, address: '127.0.0.1', protocol: 'tcp', pid: 4100 }],
  processes: [
    {
      pid: 4100,
      ppid: 1,
      pgid: 4100,
      name: 'node',
      cwd: '/mock/harborline/payments-api',
      startedAt: TAKEN_AT - 3_600_000,
      cpuPercent: 1.2,
      rssBytes: 212 * 1024 * 1024,
      uid: 501,
      argsMasked: 'node server.js',
    },
  ],
  takenAt: TAKEN_AT,
  isPlatformSupported: true,
};

let resizer: ReturnType<typeof installFakeResizeObserver>;

beforeEach(async () => {
  await resetStoryStore();
  resizer = installFakeResizeObserver();
  vi.spyOn(document, 'hasFocus').mockImplementation(() => true);
  stubStoryInvoke({
    monitor_snapshot: SNAPSHOT,
    process_ledger_list: [],
    monitor_watched_ports: [],
  });
  useAppStore.setState({ monitorPinned: [{ port: 5005, description: 'Ledger web' }] });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

type WidthParams = {
  readonly width: number;
};

const renderAt = async ({ width }: WidthParams): Promise<void> => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rectOf(
    this: Element,
  ) {
    return this.hasAttribute('data-fit-columns')
      ? new DOMRect(0, 0, width, 600)
      : new DOMRect(0, 0, 0, 0);
  });
  render(
    <ObjectMenuProvider>
      <MonitoringDrawer onClose={() => undefined} />
    </ObjectMenuProvider>,
  );
  await waitFor(() => expect(document.querySelector('[data-port-row="5005"]')).not.toBeNull(), {
    timeout: 4000,
  });
  act(() => resizer.resizeAll());
};

const ROW_SELECTOR = '[data-port-row="5005"] [data-fit-row]';

type TracksParams = {
  readonly template: string;
};

const trackCountOf = ({ template }: TracksParams): number => {
  let depth = 0;
  let count = 0;
  let isInTrack = false;
  for (const char of template) {
    if (char === '(') {
      depth += 1;
    }
    if (char === ')') {
      depth -= 1;
    }
    if (char === ' ' && depth === 0) {
      isInTrack = false;
      continue;
    }
    if (!isInTrack) {
      count += 1;
      isInTrack = true;
    }
  }
  return count;
};

const shapeOfRow = () => {
  const row = document.querySelector(ROW_SELECTOR);
  if (row === null) {
    throw new Error('No row');
  }
  const template = (
    /grid-template-columns:([^;]+);/.exec(row.getAttribute('style') ?? '')?.[1] ?? ''
  ).trim();
  return { cells: row.children.length, tracks: trackCountOf({ template }) };
};

describe('the Monitoring panel columns', () => {
  it.each([
    [900, 8],
    [520, 7],
    [440, 6],
    [380, 5],
    [320, 4],
  ])('at %i px keeps %i cells, one for every track', async (width, cells) => {
    await renderAt({ width });

    const shape = shapeOfRow();
    expect(shape.cells).toBe(cells);
    expect(shape.tracks).toBe(cells);
  });

  it('keeps the name and the menu in every width', async () => {
    await renderAt({ width: 320 });

    const row = document.querySelector(ROW_SELECTOR);
    expect(row?.textContent).toContain(':5005');
    expect(row?.querySelector('.row-actions')).not.toBeNull();
    screen.getByRole('region', { name: 'Monitoring' });
  });
});
