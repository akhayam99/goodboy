// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CodeXml, Terminal } from '@goodboy/ui/icons';
import { CONCEPT_ICONS } from '../../../../../../shared/components/conceptIcons';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../../registry';
import { BROWSER_PANE_SCENES } from './browser-pane';

const WAIT = { timeout: 15_000 };
const MAC_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';

const PATH_DATA = / d="[^"]+"/g;

type MountParams = {
  readonly id: string;
};

type MarkupParams = {
  readonly markup: string;
};

const pathsOf = ({ markup }: MarkupParams): string => (markup.match(PATH_DATA) ?? []).join('');

beforeAll(async () => {
  await importStore();
  installFakeResizeObserver();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  clearSceneInvoke();
});

const mount = ({ id }: MountParams) => {
  const Scene = BROWSER_PANE_SCENES[id];
  if (Scene === undefined) {
    throw new Error(`no scene ${id}`);
  }
  return render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

describe('the browser pane scenes', () => {
  it('registers every state in light and dark for the capture', () => {
    expect(Object.keys(BROWSER_PANE_SCENES).sort()).toEqual([
      'browser-act',
      'browser-act-ask',
      'browser-act-ask-dark',
      'browser-act-dark',
      'browser-act-signin',
      'browser-act-signin-dark',
      'browser-act-write',
      'browser-act-write-dark',
      'browser-console',
      'browser-console-dark',
      'browser-console-right',
      'browser-console-right-dark',
      'browser-errors',
      'browser-errors-dark',
      'browser-handoff',
      'browser-handoff-dark',
      'browser-lend',
      'browser-lend-dark',
      'browser-lend-ended',
      'browser-lend-ended-dark',
      'browser-lend-read',
      'browser-lend-read-dark',
      'browser-network',
      'browser-network-dark',
      'browser-network-detail',
      'browser-network-detail-dark',
      'browser-page',
      'browser-page-dark',
      'browser-pane',
      'browser-pane-address',
      'browser-pane-address-dark',
      'browser-pane-cover',
      'browser-pane-cover-dark',
      'browser-pane-dark',
      'browser-pane-field',
      'browser-pane-field-dark',
      'browser-pane-find',
      'browser-pane-find-dark',
      'browser-pane-find-missing',
      'browser-pane-find-missing-dark',
      'browser-pane-keys',
      'browser-pane-keys-dark',
      'browser-pane-loading',
      'browser-pane-loading-dark',
      'browser-pane-more',
      'browser-pane-more-dark',
      'browser-pane-passkey',
      'browser-pane-passkey-dark',
      'browser-pane-saved-copy',
      'browser-pane-saved-copy-dark',
      'browser-pane-tabs',
      'browser-pane-tabs-dark',
      'browser-peek',
      'browser-peek-dark',
      'browser-pick',
      'browser-pick-dark',
      'browser-site-data',
      'browser-site-data-dark',
      'browser-width-phone',
      'browser-width-tablet',
      'browser-workspace',
      'browser-workspace-dark',
    ]);
    for (const [id, Scene] of Object.entries(BROWSER_PANE_SCENES)) {
      expect(MOCK_SCENES[id]).toBe(Scene);
    }
  });

  it.each([
    ['browser-lend', 'The Lead can read this tab while it stays on localhost:5173.'],
    ['browser-lend-dark', 'The Lead can read this tab while it stays on localhost:5173.'],
    ['browser-lend-read', /A Scout of the Lead read the page, last at/],
    ['browser-lend-read-dark', /A Scout of the Lead read the page, last at/],
    ['browser-lend-ended', 'The Lead can no longer read this tab: it left localhost:5173.'],
    ['browser-lend-ended-dark', 'The Lead can no longer read this tab: it left localhost:5173.'],
    ['browser-act', /^Typed "Northwind 42" in Customer, at /],
    ['browser-act-dark', /^Typed "Northwind 42" in Customer, at /],
    ['browser-act-ask', 'Let the Lead press "Pay $85.00"?'],
    ['browser-act-ask-dark', 'Let the Lead press "Pay $85.00"?'],
    ['browser-act-write', 'Let the Lead write this in "Comment"?'],
    ['browser-act-write-dark', 'Let the Lead write this in "Comment"?'],
    ['browser-act-signin', 'This page wants a sign in. Do it yourself, then ask again.'],
    ['browser-act-signin-dark', 'This page wants a sign in. Do it yourself, then ask again.'],
  ])('shows the lend line of %s', async (id, text) => {
    mount({ id });

    expect(await screen.findByText(text, {}, WAIT)).toBeTruthy();
  });

  it('opens the browser beside the session with its tabs in the head and its address in the row', async () => {
    mount({ id: 'browser-pane' });

    const pane = await screen.findByRole('region', { name: 'Browser' }, WAIT);
    const strip = within(pane).getByRole('navigation', { name: 'Browser tabs' });
    const pill = within(pane).getByRole('button', {
      name: 'Edit address, Checkout, localhost:5173',
    });
    expect(pill.textContent).toContain('localhost:5173');
    expect(within(pane).queryByRole('combobox', { name: 'Address or search' })).toBeNull();
    within(strip).getByRole('button', { name: 'Staging checkout, pinned' });
    expect(strip.closest('[data-dock-panel-head]')).not.toBeNull();
    expect(pane.querySelector('[data-browser-row]')?.contains(strip)).toBe(false);
    expect(pane.querySelector('[data-browser-row]')?.contains(pill)).toBe(true);
    expect(screen.getAllByTestId('pane-toggle-browser')[0]?.getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it.each(['browser-pane', 'browser-pane-dark'])(
    'draws one selected surface on the shown tab, never a pill inside it (%s)',
    async (id) => {
      mount({ id });

      const pane = await screen.findByRole('region', { name: 'Browser' }, WAIT);
      const strip = within(pane).getByRole('navigation', { name: 'Browser tabs' });
      const shown = strip.querySelector('[data-browser-tab="active"]');
      expect(strip.querySelectorAll('[data-browser-tab="active"]')).toHaveLength(1);
      expect(shown?.querySelector('[aria-current="page"]')?.getAttribute('aria-label')).toBe(
        'Checkout',
      );
      expect(shown?.querySelectorAll('[data-selected="true"], [data-browser-pill]')).toHaveLength(
        0,
      );
    },
  );

  it.each(['browser-workspace', 'browser-workspace-dark'])(
    'opens the browser on the Board with the workspace tabs and no pin (%s)',
    async (id) => {
      mount({ id });

      const pane = await screen.findByRole('region', { name: 'Browser' }, WAIT);
      const strip = within(pane).getByRole('navigation', { name: 'Browser tabs' });
      within(pane).getByRole('button', { name: /^Edit address, Checkout/ });
      within(strip).getByRole('button', { name: /^Tax rates/ });
      expect(within(strip).queryByRole('button', { name: 'Staging checkout, pinned' })).toBeNull();
      within(pane).getByRole('button', { name: 'New tab' });
    },
  );

  it.each(['browser-console', 'browser-console-dark'])(
    'gives the console toggle its own icon, not the terminal one (%s)',
    async (id) => {
      mount({ id });

      await screen.findByRole('region', { name: 'Console' }, WAIT);
      const toggle = screen.getByRole('button', { name: 'Console' }).querySelector('svg');
      const drawn = pathsOf({ markup: toggle?.outerHTML ?? '' });
      expect(drawn).toBe(pathsOf({ markup: renderToStaticMarkup(<CodeXml />) }));
      expect(drawn).not.toBe(pathsOf({ markup: renderToStaticMarkup(<Terminal />) }));
      expect(drawn).not.toBe(pathsOf({ markup: renderToStaticMarkup(<CONCEPT_ICONS.terminal />) }));
    },
  );

  it('opens the console under the page with a row per level and the failed request', async () => {
    mount({ id: 'browser-console' });

    const region = await screen.findByRole('region', { name: 'Console' }, WAIT);
    await waitFor(
      () => expect(region.querySelectorAll('[data-console-level]')).toHaveLength(4),
      WAIT,
    );
    expect(
      Array.from(region.querySelectorAll('[data-console-level]'), (node) =>
        node.getAttribute('data-console-level'),
      ),
    ).toEqual(['error', 'warn', 'info', 'log']);
    expect(within(region).getByRole('tab', { name: /Network/ }).textContent).toBe('Network3');
    expect(screen.getByRole('button', { name: 'Console' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('picks the pay button and opens the message to the Lead under the row', async () => {
    mount({ id: 'browser-pick' });

    const card = await screen.findByRole(
      'group',
      { name: 'Send what you picked to the Lead' },
      WAIT,
    );
    expect(card.textContent).toContain('<PayButton>  src/checkout/PayButton.tsx:42');
    within(card).getByRole('textbox', { name: 'Note for the Lead' });
    expect(
      screen.getByRole('button', { name: 'Select an element' }).getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('opens the errors from the Console button with its count, the repeated one grouped and expanded', async () => {
    mount({ id: 'browser-errors' });

    const region = await screen.findByRole('region', { name: 'Console' }, WAIT);
    const tab = await within(region).findByRole('tab', { name: /Errors/ }, WAIT);
    expect(tab.getAttribute('aria-selected')).toBe('true');
    expect(tab.textContent).toBe('Errors6');
    const consoleButton = screen.getByRole('button', { name: 'Console' });
    expect(consoleButton.getAttribute('aria-pressed')).toBe('true');
    const notes = (consoleButton.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent);
    expect(notes).toContain('6 errors');
    const list = within(region).getByRole('list', { name: 'Errors' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    const stack = within(region).getByRole('group', { name: 'Stack' });
    within(stack).getByText(
      /^First at \d\d:\d\d:\d\d, last at \d\d:\d\d:\d\d\. Uncaught exception\.$/,
    );
    within(region).getByRole('button', { name: /^Send all to / });
  });

  it('docks the tools right of the page when the pane chose the right', async () => {
    mount({ id: 'browser-console-right' });

    const region = await screen.findByRole('region', { name: 'Console' }, WAIT);
    expect(region.getAttribute('data-tools-side')).toBe('right');
    within(region).getByRole('button', { name: 'Dock under the page' });
  });

  it('lists the requests of the load in a table with type filters and a summary', async () => {
    mount({ id: 'browser-network' });

    const region = await screen.findByRole('region', { name: 'Console' }, WAIT);
    const table = await within(region).findByRole('list', { name: 'Requests' }, WAIT);
    expect(table.querySelectorAll('[data-row-key]')).toHaveLength(10);
    within(table).getByRole('button', { name: 'POST /api/charge, 500' });
    within(region).getByRole('combobox', { name: 'Request type' });
    within(region).getByRole('button', { name: 'Failed only' });
    within(region).getByText('10 requests · 14 KB · Loaded in 612 ms');
  });

  it('opens the failed request in a detail beside the requests', async () => {
    mount({ id: 'browser-network-detail' });

    const region = await screen.findByRole('region', { name: 'Console' }, WAIT);
    const detail = await within(region).findByRole('region', { name: 'Request' }, WAIT);
    within(detail).getByText('POST /api/charge');
    within(detail).getByText('500 · 380 ms · 38 B');
    expect(within(detail).getByLabelText('Response body').textContent).toBe(
      '{\n  "error": "idempotency key reused"\n}',
    );
    within(detail).getByRole('button', { name: /^Send request to / });
    within(region).getByRole('list', { name: 'Requests' });
  });

  it('frames the page at the width of the phone and tablet presets', async () => {
    mount({ id: 'browser-width-phone' });
    const pane = await screen.findByRole('region', { name: 'Browser' }, WAIT);
    const frame = pane.querySelector('[data-device-frame]');
    expect(frame?.getAttribute('style')).toContain('max-width: 408px');
    cleanup();

    mount({ id: 'browser-width-tablet' });
    const tabletPane = await screen.findByRole('region', { name: 'Browser' }, WAIT);
    expect(tabletPane.querySelector('[data-device-frame]')?.getAttribute('style')).toContain(
      'max-width: 786px',
    );
  });

  it('shows a saved report in a tab beside the session', async () => {
    mount({ id: 'browser-pane-saved-copy' });

    const pane = await screen.findByRole('region', { name: 'Browser' }, WAIT);
    const pill = within(pane).getByRole('button', { name: /^Edit address, Rounding drift/ });
    expect(pill.textContent).toContain('index.html');
  });

  it('opens the Browser pane with the tab of the session and the Browser tool selected', async () => {
    mount({ id: 'browser-page' });

    const pane = await screen.findByRole('region', { name: 'Browser' }, WAIT);
    await within(pane).findByRole('button', { name: /^Edit address, Checkout/ }, WAIT);
    expect(
      document.querySelector('[data-testid="pane-toggle-browser"]')?.getAttribute('aria-pressed'),
    ).toBe('true');
    expect(document.querySelector('[data-browser-page]')).toBeNull();
  });

  it('shows the address being edited, selected, under the pill', async () => {
    mount({ id: 'browser-pane-address' });

    const pane = await screen.findByRole('region', { name: 'Browser' }, WAIT);
    const field = await within(pane).findByRole('combobox', { name: 'Address or search' }, WAIT);
    expect(field).toHaveProperty('value', 'http://localhost:5173/checkout');
    expect(within(pane).queryByRole('button', { name: /^Edit address/ })).toBeNull();
  });

  it.each(['browser-pane-field', 'browser-pane-field-dark'])(
    'floats the suggestions for a typed word over the page, anchored to the row (%s)',
    async (id) => {
      mount({ id });

      const pane = await screen.findByRole('region', { name: 'Browser' }, WAIT);
      const list = await screen.findByRole('listbox', { name: 'Suggestions' }, WAIT);
      await within(list).findByRole('option', { name: 'Confirm order' }, WAIT);
      expect(pane.contains(list)).toBe(false);
      expect(list.closest('[data-anchored-layer]')).not.toBeNull();
    },
  );

  it('lists the tabs and a visit for a typed word', async () => {
    mount({ id: 'browser-pane-field' });

    const pane = await screen.findByRole('region', { name: 'Browser' }, WAIT);
    const list = await screen.findByRole('listbox', { name: 'Suggestions' }, WAIT);
    await within(list).findByRole('option', { name: 'Confirm order' }, WAIT);
    expect(within(pane).getByRole('combobox', { name: 'Address or search' })).toHaveProperty(
      'value',
      'check',
    );
    expect(
      within(list)
        .getAllByRole('group')
        .map((group) => group.getAttribute('aria-label')),
    ).toEqual(['Tabs', 'Visited']);
    expect(within(list).getByRole('option', { name: 'Staging checkout' }).textContent).toContain(
      'Pinned',
    );
  });

  it('opens the find bar under the row with a typed word that the page has', async () => {
    mount({ id: 'browser-pane-find' });

    const pane = await screen.findByRole('region', { name: 'Browser' }, WAIT);
    const bar = await within(pane).findByRole('search', { name: 'Find in page' }, WAIT);
    await waitFor(
      () =>
        expect(within(bar).getByRole('textbox', { name: 'Find in page' })).toHaveProperty(
          'value',
          'retry',
        ),
      WAIT,
    );
    await waitFor(() => expect(within(bar).getByRole('status').textContent).toBe('1 of 6'), WAIT);
    within(bar).getByRole('button', { name: 'Close find' });
  });

  it('opens the find bar with a typed word that the page does not have', async () => {
    mount({ id: 'browser-pane-find-missing' });

    const pane = await screen.findByRole('region', { name: 'Browser' }, WAIT);
    const bar = await within(pane).findByRole('search', { name: 'Find in page' }, WAIT);
    await waitFor(() => expect(within(bar).getByRole('status').textContent).toBe('No match'), WAIT);
  });

  it('shows the page loading with a line under the row, Stop, a fetched icon and a Forward that is off', async () => {
    mount({ id: 'browser-pane-loading' });

    const pane = await screen.findByRole('region', { name: 'Browser' }, WAIT);
    within(pane).getByRole('progressbar', { name: 'Loading page' });
    within(pane).getByRole('button', { name: 'Stop' });
    expect(within(pane).queryByRole('button', { name: 'Reload' })).toBeNull();
    const pill = within(pane).getByRole('button', {
      name: 'Edit address, Checkout, localhost:5173',
    });
    await waitFor(() => expect(pill.querySelector('img')).not.toBeNull(), WAIT);
    await waitFor(
      () =>
        expect(within(pane).getByRole('button', { name: 'Forward' }).hasAttribute('disabled')).toBe(
          true,
        ),
      WAIT,
    );
    expect(within(pane).getByRole('button', { name: 'Back' }).hasAttribute('disabled')).toBe(false);
  });

  it('opens the page menu with its six rows, the lend row second', async () => {
    mount({ id: 'browser-pane-more' });

    const menu = await screen.findByRole('menu', undefined, WAIT);
    const rows = within(menu).getAllByRole('menuitem');
    expect(rows).toHaveLength(6);
    expect(rows[1]?.textContent).toContain('Lend this tab to the Lead');
  });

  it('opens the site data of the workspace from Develop with the tab site first', async () => {
    const agent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(MAC_AGENT);
    onTestFinished(() => agent.mockRestore());
    mount({ id: 'browser-site-data' });

    const panel = await screen.findByRole('dialog', { name: 'Site data' }, WAIT);
    await within(panel).findByText('4 sites keep data in this workspace.', {}, WAIT);
    const rows = panel.querySelectorAll('[data-site-record]');
    expect([...rows].map((row) => row.getAttribute('data-site-record'))).toEqual([
      'harborline.dev',
      'cascadia-id.com',
      'localhost',
      'notify-relay.dev',
    ]);
    within(panel).getByText('Sign-in for this tab');
    expect(screen.queryByRole('menu', { name: 'Page menu' })).toBeNull();
  });

  it('opens the page menu on the Add to message row first', async () => {
    mount({ id: 'browser-handoff' });

    const menu = await screen.findByRole('menu', undefined, WAIT);
    expect(within(menu).getAllByRole('menuitem')[0]?.textContent).toContain('Add to message');
  });

  it('peeks a localhost link in a decision with the title of its open tab', async () => {
    mount({ id: 'browser-peek' });

    await screen.findByRole('link', { name: 'localhost:5173/checkout' }, WAIT);
    const card = await screen.findByTestId('browser-link-peek', undefined, WAIT);
    expect(card.textContent).toContain('Checkout');
    expect(card.textContent).toContain('http://localhost:5173/checkout');
    expect(card.textContent).toContain('Shows its tab beside the session.');
    expect(screen.queryByRole('region', { name: 'Browser' })).toBeNull();
  });

  it('says a sign-in asked for a passkey above the tab it belongs to', async () => {
    mount({ id: 'browser-pane-passkey' });

    const pane = await screen.findByRole('region', { name: 'Browser' }, WAIT);
    const pill = await within(pane).findByRole('button', { name: /^Edit address/ }, WAIT);
    expect(pill.textContent).toContain('id.cascadia.dev');
    const title = await within(pane).findByText(
      "This passkey request can't be answered here. Sign in another way on this page.",
      {},
      WAIT,
    );
    const notice = title.closest<HTMLElement>('[role="status"]');
    if (notice === null) {
      throw new Error('The passkey notice has no status region.');
    }
    expect(within(notice).queryByRole('button', { name: 'Open in your browser' })).toBeNull();
    fireEvent.click(within(notice).getByRole('button', { name: 'Dismiss' }));

    await waitFor(
      () =>
        expect(
          screen.queryByText(
            "This passkey request can't be answered here. Sign in another way on this page.",
          ),
        ).toBeNull(),
      WAIT,
    );
  });

  it('keeps the tabs that fit in the head and counts the rest on a button', async () => {
    mount({ id: 'browser-pane-tabs' });

    const pane = await screen.findByRole('region', { name: 'Browser' }, WAIT);
    const list = within(pane).getByRole('navigation', { name: 'Browser tabs' });
    const inactive = list.querySelectorAll('[data-browser-tab="tab"]');
    expect(inactive.length).toBeGreaterThan(0);
    within(list).getByRole('group', { name: /^Pinned · / });
    expect(list.closest('[data-dock-panel-head]')).not.toBeNull();
    expect(within(pane).queryByRole('button', { name: /tab list$/ })).toBeNull();
  });

  it('lists the tabs of every session and the pins in the palette, each with its place', async () => {
    mount({ id: 'browser-pane-keys' });

    const dialog = await screen.findByRole('dialog', {}, WAIT);
    await within(dialog).findByText('PR #318', {}, WAIT);
    within(dialog).getByText('Tax rates');
    within(dialog).getByText('Staging checkout');
    within(dialog).getByText('Pinned');
    expect(within(dialog).getAllByText('Browser tab')).toHaveLength(2);
  });

  it('opens a menu over the page for the cover capture', async () => {
    mount({ id: 'browser-pane-cover' });

    await screen.findByRole('region', { name: 'Browser' }, WAIT);
    const menu = await screen.findByRole('menu', { name: 'Page actions' }, WAIT);
    expect(within(menu).getAllByRole('menuitem')).toHaveLength(3);
  });

  it('marks the sleeping tab in the row and shows the pin as a square icon', async () => {
    mount({ id: 'browser-pane' });

    const pane = await screen.findByRole('region', { name: 'Browser' }, WAIT);
    const list = within(pane).getByRole('navigation', { name: 'Browser tabs' });
    await within(list).findByRole('button', { name: 'Tax rates, asleep' }, WAIT);
    const pin = within(list).getByRole('button', { name: 'Staging checkout, pinned' });
    expect(pin.closest('[data-browser-tab]')?.getAttribute('data-browser-tab')).toBe('pin');
    expect(within(pin).queryByText('Staging checkout')).toBeNull();
  });
});
