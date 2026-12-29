// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { ProviderId } from '@goodboy/types';
import { STORE_IMPORT_TIMEOUT_MS, importStore, type StoryStore } from '../../../store/storyHarness';
import { SETTING_HIDDEN_MODELS } from '../../../features/settings/settings';
import { RoutingPicker } from './index';

const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Edg/143.0';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';
const NOTE = "Codex · Can't use your connected tools on Windows";

let useAppStore: StoryStore;

type PickerParams = {
  readonly userAgent: string;
  readonly provider: ProviderId;
  readonly connected?: ReadonlyArray<ProviderId>;
};

const openPicker = ({
  userAgent,
  provider,
  connected = ['anthropic', 'codex'],
}: PickerParams): void => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
  render(
    <RoutingPicker
      connectedProviders={connected}
      provider={provider}
      model=""
      effort={{ editable: true, value: 'high' }}
      disabled={false}
      ariaLabel="routing"
      presentation="inline"
      availability="setup"
      onChange={() => undefined}
    />,
  );
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(() => {
  useAppStore.setState({ settings: { [SETTING_HIDDEN_MODELS]: '{}' } });
});

afterEach(() => {
  useAppStore.setState({ settings: {} });
  cleanup();
  vi.restoreAllMocks();
});

describe('what the picker says of the connected tools', () => {
  it('names the limit of Codex on Windows', () => {
    openPicker({ userAgent: WINDOWS, provider: 'codex' });

    expect(screen.getAllByRole('note').map((note) => note.textContent)).toContain(NOTE);
  });

  it.each([
    ['Codex on a Mac', MAC, 'codex'],
    ['Claude on Windows', WINDOWS, 'anthropic'],
  ] as const)('says nothing for %s', (_name, userAgent, provider) => {
    openPicker({ userAgent, provider });

    expect(screen.queryByText(NOTE)).toBeNull();
  });

  it('leaves a provider that is not connected with its own line', () => {
    openPicker({ userAgent: WINDOWS, provider: 'codex', connected: ['anthropic'] });

    expect(screen.queryByText(NOTE)).toBeNull();
  });
});
