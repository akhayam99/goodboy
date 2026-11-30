// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { SCENE_ANSWER } from './meetingsSceneSeed';
import { MEETINGS_SCENES } from './meetings';

const WAIT = { timeout: 8_000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  vi.spyOn(document, 'hasFocus').mockImplementation(() => true);
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
  vi.restoreAllMocks();
});

type SceneId = keyof typeof MEETINGS_SCENES;

type MountParams = {
  readonly id: SceneId;
};

const mount = ({ id }: MountParams): void => {
  const Scene = MEETINGS_SCENES[id];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

describe('the meeting scenes', () => {
  it('registers every scene for the capture', () => {
    expect(Object.keys(MEETINGS_SCENES).sort()).toEqual([
      'meeting-ask',
      'meeting-notes',
      'meeting-report',
      'meeting-transcript',
      'meetings-list',
    ]);
  });

  it('lists every meeting that holds notes, a transcript or a report, newest first', async () => {
    mount({ id: 'meetings-list' });

    const page = await waitFor(() => {
      const found = document.querySelector<HTMLElement>('[data-meetings-page]');
      expect(found).not.toBeNull();
      return found ?? document.body;
    }, WAIT);
    const rows = await within(page).findAllByRole('button', { name: /, / }, WAIT);
    expect(rows.map((row) => row.getAttribute('aria-label')?.split(',')[0])).toEqual([
      'Northwind sync: payments-api rollout',
      'Harborline design crit',
      'Acme onboarding',
    ]);
  });

  it('mounts the list in the app frame, inside the body of its page', async () => {
    mount({ id: 'meetings-list' });

    const page = await waitFor(() => {
      const found = document.querySelector('[data-meetings-page]');
      expect(found).not.toBeNull();
      return found ?? document.body;
    }, WAIT);
    const frame = document.querySelector('[data-studio="calendarMeeting"]');
    expect(frame?.contains(page)).toBe(true);
    expect(page.closest('[data-slot="pane-body"]')).not.toBeNull();
  });

  it('puts the meeting page in the body of its page, with the side column after the content', async () => {
    mount({ id: 'meeting-transcript' });

    const page = await waitFor(() => {
      const found = document.querySelector('[data-meeting-page]');
      expect(found).not.toBeNull();
      expect(document.querySelector('[data-meeting-transcript]')).not.toBeNull();
      return found ?? document.body;
    }, WAIT);
    expect(page.closest('[data-slot="pane-body"]')).not.toBeNull();
    const side = page.querySelector('[data-meeting-side]');
    expect(side?.parentElement?.firstElementChild).not.toBe(side);
    expect(side?.parentElement?.lastElementChild).toBe(side);
  });

  it('reads the transcript first and keeps Ask as one quiet row after it', async () => {
    mount({ id: 'meeting-transcript' });

    await waitFor(() => {
      expect(document.querySelector('[data-meeting-transcript]')).not.toBeNull();
      expect(document.querySelector('[data-meeting-ask]')).not.toBeNull();
    }, WAIT);
    const transcript = document.querySelector('[data-meeting-transcript]');
    const ask = document.querySelector('[data-meeting-ask]');
    expect(
      transcript?.compareDocumentPosition(ask ?? document.body) ===
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBe(true);
    expect(ask?.querySelector('textarea')?.getAttribute('rows')).toBe('1');
    expect(ask?.querySelector('h3')).toBeNull();
  });

  it('opens a meeting on its notes', async () => {
    mount({ id: 'meeting-notes' });

    await screen.findByText('Dov wants the migration merged before the cutover.', {}, WAIT);
    screen.getByText('Ask Ana for the ledger-core numbers by Wednesday.');
    expect(screen.getByRole('tab', { name: 'Notes' }).getAttribute('aria-selected')).toBe('true');
  });

  it('shows the transcript with two named speakers and the mic as You', async () => {
    mount({ id: 'meeting-transcript' });

    const list = await waitFor(() => {
      const found = document.querySelector<HTMLElement>('[data-meeting-transcript]');
      expect(found).not.toBeNull();
      return found ?? document.body;
    }, WAIT);
    expect(within(list).getAllByText('Mara Acme').length).toBeGreaterThan(0);
    expect(within(list).getAllByText('Dov Cascadia').length).toBeGreaterThan(0);
    expect(within(list).getAllByText('You').length).toBeGreaterThan(0);
  });

  it('shows the prepared report with its decisions and actions', async () => {
    mount({ id: 'meeting-report' });

    await screen.findByText(/The payments-api rollout is ready for Thursday/, {}, WAIT);
    screen.getByRole('heading', { name: 'Decisions' });
    screen.getByRole('heading', { name: 'Actions' });
    screen.getByText('Ship the payments-api rollout on Thursday morning.');
    screen.getByText('Confirm the ledger-core numbers');
  });

  it('asks a question on its own and shows the answer under it', async () => {
    mount({ id: 'meeting-ask' });

    const answer = await screen.findByRole('group', { name: 'Answer' }, WAIT);
    expect(answer.textContent).toContain('Who owns the cutover?');
    expect(answer.textContent).toContain(SCENE_ANSWER);
  });
});
