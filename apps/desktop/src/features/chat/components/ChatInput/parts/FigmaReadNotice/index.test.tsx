// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { nextSessionId } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../../../store/storyHarness';
import type { FigmaRead } from '../../../../../../store/slices/figma-reads/state';
import { openFigmaSignIn } from '../../../../../browser/figmaRead/openFigmaSignIn';
import { FigmaReadNotice } from './index';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../browser/figmaRead/openFigmaSignIn', () => ({
  openFigmaSignIn: vi.fn(async () => 'opened' as const),
}));

const SESSION_ID = nextSessionId();
const URL = 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=12-34';

let useAppStore: StoryStore;
const readFigmaFrame = vi.fn(async () => null);

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  readFigmaFrame.mockClear();
  vi.mocked(openFigmaSignIn).mockClear();
  useAppStore.setState({
    sessionSlots: { [SESSION_ID]: [{ key: 'figma_frame', value: URL, enabled: true }] },
    readFigmaFrame,
  });
});

afterEach(() => {
  cleanup();
});

type SeedParams = {
  readonly read: FigmaRead | undefined;
};

const seed = ({ read }: SeedParams) => {
  act(() => {
    useAppStore.setState({ figmaReads: read === undefined ? {} : { [SESSION_ID]: read } });
  });
};

describe('FigmaReadNotice', () => {
  it('shows nothing before a read, after a read that worked, and for another link', () => {
    render(<FigmaReadNotice sessionId={SESSION_ID} />);
    expect(screen.queryByTestId('figma-read-notice')).toBeNull();
    seed({ read: { phase: 'ready', url: URL } });
    expect(screen.queryByTestId('figma-read-notice')).toBeNull();
    seed({
      read: {
        phase: 'blocked',
        url: 'https://www.figma.com/design/Other/X?node-id=1-2',
        reason: 'network',
      },
    });
    expect(screen.queryByTestId('figma-read-notice')).toBeNull();
  });

  it('says the frame is being read, with no action', () => {
    render(<FigmaReadNotice sessionId={SESSION_ID} />);
    seed({ read: { phase: 'reading', url: URL } });
    screen.getByText('Reading the Figma frame.');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('asks the user once to sign in, opens Figma in the browser, then offers to read again', async () => {
    render(<FigmaReadNotice sessionId={SESSION_ID} />);
    seed({ read: { phase: 'blocked', url: URL, reason: 'not_signed_in' } });
    screen.getByText("This frame wasn't read because you're not signed in to Figma.");
    fireEvent.click(screen.getByRole('button', { name: 'Sign in to Figma' }));
    expect(openFigmaSignIn).toHaveBeenCalledWith({ sessionId: SESSION_ID });
    expect(readFigmaFrame).not.toHaveBeenCalled();
    await screen.findByText('Sign in to Figma in the browser, then read the frame again.');
    fireEvent.click(screen.getByRole('button', { name: 'Read the frame' }));
    expect(readFigmaFrame).toHaveBeenCalledWith({ sessionId: SESSION_ID, url: URL, isRetry: true });
    expect(openFigmaSignIn).toHaveBeenCalledTimes(1);
  });

  it('keeps the sign-in action when the browser tab could not be opened', async () => {
    vi.mocked(openFigmaSignIn).mockResolvedValueOnce('failed');
    render(<FigmaReadNotice sessionId={SESSION_ID} />);
    seed({ read: { phase: 'blocked', url: URL, reason: 'not_signed_in' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in to Figma' }));
    await vi.waitFor(() => expect(openFigmaSignIn).toHaveBeenCalledTimes(1));
    screen.getByRole('button', { name: 'Sign in to Figma' });
    expect(screen.queryByRole('button', { name: 'Read the frame' })).toBeNull();
  });

  it('names the reason of any other failure on one line and offers Retry', () => {
    render(<FigmaReadNotice sessionId={SESSION_ID} />);
    seed({ read: { phase: 'blocked', url: URL, reason: 'no_access' } });
    screen.getByText(
      "This frame wasn't read because your Figma account has no access to the file.",
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(readFigmaFrame).toHaveBeenCalledWith({ sessionId: SESSION_ID, url: URL, isRetry: true });
    expect(openFigmaSignIn).not.toHaveBeenCalled();
  });
});
