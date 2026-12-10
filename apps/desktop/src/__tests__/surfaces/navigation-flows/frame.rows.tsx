import { expect } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { FRAME_BAND_PX, frameGeometryOf, type FramePage } from '@goodboy/ui';
import {
  CRUMB_ROWS,
  type Row,
  WAIT,
  studio,
  branchTab,
  click,
  clickButton,
  getSection,
  heading,
  lens,
  openCrumb,
  openPalette,
  settle,
  pressBoardKey,
  openTerminalPage,
} from './harness';

const doorOf = (name: string): HTMLElement => {
  const door = document.querySelector<HTMLElement>(
    `[data-shell-rail] [data-shell-rail-item="${name}"]`,
  );
  if (door === null) {
    throw new Error(`no ${name} place on the rail`);
  }
  return door;
};

const titleRowOf = (title: HTMLElement): HTMLElement | null =>
  title.closest<HTMLElement>('[data-slot="pane-title-row"]');

const onlyH1 = ({ scope }: { readonly scope: ParentNode }): HTMLElement => {
  const titles = [...scope.querySelectorAll<HTMLElement>('h1')].filter(
    (title) => title.closest('.invisible, [inert], [hidden], [style*="display: none"]') === null,
  );
  expect(titles).toHaveLength(1);
  return titles[0] as HTMLElement;
};

type GridParams = {
  readonly page: FramePage;
  readonly isStudio: boolean;
};

const expectOnPagePrimitive = ({
  page,
  title,
}: {
  readonly page: FramePage;
  readonly title: HTMLElement;
}): void => {
  const header = title.closest<HTMLElement>('[data-page-header]');
  expect(header, `${page} draws its title through the page header`).not.toBeNull();
  expect(header?.getAttribute('data-page')).toBe(page);
  const isUnderBand = header?.hasAttribute('data-under-trail') ?? false;
  expect(header?.className.split(' ').includes('pt-2')).toBe(!isUnderBand);
};

const expectOnGrid = ({ page, isStudio }: GridParams): void => {
  const geometry = frameGeometryOf({ page });
  expect(geometry.titleCentreY).toBe(geometry.bandHeight + geometry.titleRowHeight / 2);
  expect(geometry.titleCentreY).toBe(geometry.bandHeight === FRAME_BAND_PX ? 56 : 24);
  const title = onlyH1({
    scope: isStudio ? (document.querySelector('[data-studio-frame]') ?? document) : document,
  });
  const row = titleRowOf(title);
  expect(row).not.toBeNull();
  const lead = row?.firstElementChild;
  expect(lead === title || lead?.firstElementChild === title).toBe(true);
  expectOnPagePrimitive({ page, title });
  if (!isStudio) {
    expect(document.querySelector('[data-slot="trail-bar"]')).toBeNull();
    const hasBandAbove =
      document.querySelector('[data-slot="page-trail"]') !== null ||
      document.querySelector('[data-session-head]') !== null;
    expect(
      title.closest('[data-slot="pane-header"]')?.hasAttribute('data-under-trail') ?? false,
    ).toBe(hasBandAbove);
    return;
  }
  const frame = title.closest('[data-studio-frame]');
  expect(frame).not.toBeNull();
  const header = title.closest<HTMLElement>('[data-slot="pane-header"]');
  if (geometry.bandHeight !== FRAME_BAND_PX) {
    expect(frame?.querySelector('[data-studio-band]')).toBeNull();
    expect(header?.hasAttribute('data-under-trail') ?? false).toBe(false);
    return;
  }
  if (geometry.titleLeft === 'detail') {
    const detail = title.closest('[data-studio-detail]');
    expect(detail).not.toBeNull();
    const first = detail?.firstElementChild;
    expect(
      first?.matches('[data-studio-band]') === true ||
        first?.querySelector('[data-slot="trail-bar"]') !== null,
    ).toBe(true);
  }
  if (header !== null) {
    expect(header.hasAttribute('data-under-trail')).toBe(true);
  }
  expect(frame?.querySelector('[data-studio-band] [data-page-column]')).not.toBeNull();
};

const expectInHeadSlot = (): void => {
  const title = onlyH1({ scope: document });
  const slot = title.closest<HTMLElement>('[data-session-head-page]');
  expect(slot, 'the branch draws its title in the session head page slot').not.toBeNull();
  expect(slot?.closest('[data-session-head]')?.getAttribute('data-head-nav')).toBe('crumbs');
  const outside = [...document.querySelectorAll('[data-page-header]')].filter(
    (header) => header.closest('.invisible, [inert], [hidden], [style*="display: none"]') === null,
  );
  expect(outside).toEqual([]);
  const lead = titleRowOf(title)?.firstElementChild;
  expect(lead === title || lead?.firstElementChild === title).toBe(true);
};

const expectOnSessionHead = (): void => {
  const title = onlyH1({ scope: document });
  const head = title.closest<HTMLElement>('[data-session-head]');
  expect(head, 'a session tab draws its title in the session head').not.toBeNull();
  expect(titleRowOf(title)?.parentElement?.parentElement).toBe(head);
  expect(head?.closest('[data-session-head-band]')?.className.split(' ')).toContain('py-tight');
  expect(head?.getAttribute('data-head-nav')).toBe('tabs');
  expect(document.querySelector('[data-slot="page-trail"]')).toBeNull();
};

const landsOnSessionPage =
  ({ title }: { readonly title: string }) =>
  async (): Promise<void> => {
    await heading(title);
    await waitFor(() => expectOnSessionHead(), WAIT);
  };

export const FRAME_ROWS: ReadonlyArray<Row> = [
  {
    name: 'frame: the Board title sits on one header row, no band above it',
    covers: ['navigate'],
    open: async () => {
      await pressBoardKey();
    },
    lands: async () => {
      await heading('Board');
      const title = onlyH1({ scope: document });
      const row = titleRowOf(title);
      expect(row).not.toBeNull();
      expect(row?.previousElementSibling).toBeNull();
      expect(document.querySelector('[data-slot="board-band"]')).toBeNull();
      expect(frameGeometryOf({ page: 'board' }).titleCentreY).toBe(24);
      expectOnPagePrimitive({ page: 'board', title });
    },
  },
  {
    name: 'frame: the Overview title is the one h1, on the session head row',
    covers: [],
    open: async () => {
      await settle();
    },
    lands: async (ctx) => {
      await lens(null)(ctx);
      expect((await screen.findByTestId('overview-title')).closest('h1')).not.toBeNull();
      await waitFor(() => expectOnSessionHead(), WAIT);
    },
  },
  {
    name: 'frame: the Branch title sits in the session head at every tab',
    covers: ['navigate'],
    open: async () => {
      await openCrumb(/^Branch/);
    },
    lands: async (ctx) => {
      await branchTab('pr')(ctx);
      await waitFor(() => expectInHeadSlot(), WAIT);
      const tabs = [/^Review/, /^Changes/, /^Commits/, /^Checks/];
      for (const name of tabs) {
        await click(getSection(name));
        await waitFor(() => expectInHeadSlot(), WAIT);
      }
    },
  },
  {
    name: 'frame: the Runs tab keeps the session head on the grid',
    covers: ['navigate'],
    open: async () => {
      await openCrumb(/^Runs/);
    },
    lands: landsOnSessionPage({ title: 'Runs' }),
  },
  {
    name: 'frame: the Tasks page draws no band, its title alone on the column',
    covers: ['openInbox', 'studio:inbox'],
    door: 'visible',
    open: async () => {
      await clickButton('Tasks');
    },
    lands: async () => {
      await studio('Tasks');
      await settle();
      expectOnGrid({ page: 'inbox', isStudio: true });
    },
  },
  {
    name: 'frame: the Workflows page draws no band, its title alone on the column',
    covers: ['navigate', 'studio:workflow', 'palette:Workflows'],
    door: 'palette',
    open: () => openPalette(/^Workflows$/),
    lands: async () => {
      await studio('Workflows');
      await heading('Workflows');
      await waitFor(() => expectOnGrid({ page: 'workflows', isStudio: true }), WAIT);
    },
  },
  {
    name: 'frame: the Chat page sits on the page header inset',
    covers: ['openChat', 'studio:chat'],
    door: 'visible',
    open: () => click(doorOf('chat')),
    lands: async () => {
      await studio('Chat');
      await settle();
      expectOnGrid({ page: 'chat', isStudio: true });
    },
  },
  {
    name: 'frame: the Terminal page folds its title into the tab row',
    covers: ['studio:terminal'],
    door: 'visible',
    open: async () => {
      await click(screen.getByTestId('pane-toggle-terminal'));
      await openTerminalPage();
    },
    lands: async () => {
      await studio('Terminal');
      const frame = document.querySelector('[data-studio-frame][data-studio-title="Terminal"]');
      const region = await screen.findByRole('region', { name: 'Terminal' });
      expect(frame?.contains(region)).toBe(true);
      expect(region.querySelector('h1, [data-page-header]')).toBeNull();
    },
  },
  {
    name: 'frame: the Monitoring page sits on the page header inset, Close last',
    covers: ['palette:Monitoring'],
    open: () => openPalette(/^Monitoring/, 'Monitoring'),
    lands: async () => {
      await studio('Monitoring');
      await heading('Monitoring');
      await waitFor(() => expectOnGrid({ page: 'monitoring', isStudio: true }), WAIT);
    },
  },
];
