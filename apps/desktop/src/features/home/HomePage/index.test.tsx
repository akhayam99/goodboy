// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  brandId,
  type CalendarSource,
  type CalendarSourceId,
  type WorkspaceId,
} from '@goodboy/types';
import { ToastProvider } from '../../../shared/components/Toast';
import { installFakeResizeObserver } from '../../../test/fakeResizeObserver';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { serializeHomeLayout } from '../layout/serializeHomeLayout';
import { HomePage } from './index';

const WS = brandId<WorkspaceId>({ value: 'ws-harborline' });
const MAC: CalendarSource = {
  id: brandId<CalendarSourceId>({ value: 'src-this-mac' }),
  kind: 'eventkit',
  label: 'This Mac',
  host: null,
  createdAt: 10,
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  installFakeResizeObserver();
  await resetStoryStore();
  store.setState({ loadStorage: vi.fn(async () => undefined) });
  store.setState({ currentWorkspaceId: WS, boardReady: true, switchingToWorkspaceId: null });
});

afterEach(cleanup);

const mount = () =>
  render(
    <ToastProvider>
      <HomePage workspaceId={WS} />
    </ToastProvider>,
  );

describe('HomePage', () => {
  it('names the page Home', () => {
    mount();

    screen.getByRole('heading', { name: 'Home' });
  });

  it('shows the start card and folds what is not connected into one line on an empty workspace', async () => {
    mount();

    within(screen.getByRole('region', { name: 'Start your first session' })).getByRole('button', {
      name: 'Start',
    });
    expect(document.querySelector('[data-home-widget="needsYou"]')).toBeNull();
    expect(document.querySelector('[data-home-widget="runningNow"]')).toBeNull();
    expect(document.querySelector('[data-home-widget="providerLimits"]')).toBeNull();
    expect(document.querySelector('[data-home-widget="spend"]')).toBeNull();
    expect(document.querySelector('[data-home-widget="sessionsToFinish"]')).toBeNull();
    expect(document.querySelector('[data-home-widget="tasksInbox"]')).toBeNull();
    const line = await screen.findByRole('region', { name: 'Not connected' });
    within(line).getByRole('button', { name: 'Connect a tracker' });
  });

  it('keeps the grid controls, the Hidden list and the tip behind Customize', async () => {
    mount();

    expect(screen.queryByRole('button', { name: /^Hide / })).toBeNull();
    expect(document.querySelector('[data-home-tray]')).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Customize' }));

    const done = await screen.findByRole('button', { name: 'Done' });
    expect(done.getAttribute('aria-pressed')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Customize' })).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Hide / }).length).toBeGreaterThan(0);

    fireEvent.click(done);

    expect(screen.queryByRole('button', { name: /^Hide / })).toBeNull();
  });

  it('asks to connect a calendar under the cards, and on the card while you customize', async () => {
    store.setState({ calendarSources: [] });
    mount();

    await within(await screen.findByRole('region', { name: 'Not connected' })).findByRole(
      'button',
      { name: 'Connect a calendar' },
    );
    expect(document.querySelector('[data-home-widget="nextUp"]')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Customize' }));

    expect(screen.queryByRole('region', { name: 'Not connected' })).toBeNull();
    await within(
      document.querySelector<HTMLElement>('[data-home-widget="nextUp"]') ?? document.body,
    ).findByRole('button', { name: 'Connect a calendar' });
  });

  it('loads the calendar sources itself, so Next meetings reads them in a window that never booted them', async () => {
    storySpies.getWorkspaceValue.mockResolvedValue(
      serializeHomeLayout({
        entries: [
          { id: 'nextUp', size: 'M' },
          { id: 'tasksInbox', size: 'M' },
        ],
      }),
    );
    stubStoryInvoke({ calendar_list_events: () => ({ items: [], failedSources: [] }) });
    const loadCalendarSources = vi.fn(async () => {
      store.setState({ calendarSources: [MAC] });
    });
    store.setState({ calendarSources: [], loadCalendarSources });
    mount();

    await waitFor(() =>
      expect(document.querySelector('[data-home-widget="nextUp"]')).not.toBeNull(),
    );
    expect(loadCalendarSources).toHaveBeenCalled();
  });

  it('says so when the saved layout holds only cards that have nothing to show', async () => {
    storySpies.getWorkspaceValue.mockResolvedValue(
      serializeHomeLayout({ entries: [{ id: 'needsYou', size: 'M' }] }),
    );
    mount();

    await screen.findByText('Every card is hidden. Customize brings one back.');
  });

  it('draws a skeleton for every widget while the workspace loads, and no zero', () => {
    store.setState({ boardReady: false });
    mount();

    expect(document.querySelectorAll('[data-home-widget]')).toHaveLength(6);
    expect(screen.queryByText('0')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Start your first session' })).toBeNull();
  });
});
