vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../../../store';
import { ModelChip } from './ModelChip';

afterEach(() => {
  useAppStore.setState({ voiceAnsweredBy: null });
});

describe('the model chip', () => {
  it('names the provider model that answered the last phrase', () => {
    render(<ModelChip />);

    act(() => {
      useAppStore.setState({ voiceAnsweredBy: { providerId: 'codex', model: 'gpt-5' } });
    });

    expect(screen.getByRole('button', { name: 'Model for Goodboy: gpt-5' })).toBeTruthy();
  });
});
