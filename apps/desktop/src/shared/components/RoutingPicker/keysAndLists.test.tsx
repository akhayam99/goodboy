// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import type { ProviderId } from '@goodboy/types';
import { shortcutGlyphs } from '../../keyboard/registry';
import { importStore, resetStoryStore, STORE_IMPORT_TIMEOUT_MS } from '../../../store/storyHarness';
import { RoutingPicker } from './index';

const connectedProviders: ReadonlyArray<ProviderId> = [
  'anthropic',
  'cursor',
  'codex',
  'gemini',
  'opencode',
  'openrouter',
];

const baseProps = {
  connectedProviders,
  provider: 'anthropic',
  model: 'claude-opus-5',
  effort: { editable: true, value: 'high' },
  disabled: false,
  ariaLabel: 'routing',
  onChange: vi.fn(),
} satisfies ComponentProps<typeof RoutingPicker>;

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('RoutingPicker keys, default footer and long lists', () => {
  it('never offers reply length: it belongs to the agent, not the model', () => {
    render(<RoutingPicker {...baseProps} />);
    fireEvent.click(screen.getByRole('button', { name: /routing/i }));
    expect(screen.getByRole('dialog').textContent).not.toContain('Reply length');
  });

  it('names the default in the footer and offers Use default only when changed', () => {
    const onReset = vi.fn();
    const view = render(
      <RoutingPicker
        {...baseProps}
        defaultSummary="Claude · Sonnet 5 · Medium"
        overridden={false}
        onReset={onReset}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /routing/i }));
    expect(screen.getByRole('dialog').textContent).toContain('Default: Claude · Sonnet 5 · Medium');
    expect(screen.queryByRole('button', { name: 'Use default' })).toBeNull();
    view.rerender(
      <RoutingPicker
        {...baseProps}
        defaultSummary="Claude · Sonnet 5 · Medium"
        overridden
        onReset={onReset}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Use default' }));
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens on the effort key with the effort row focused, and on the model key with the model row', () => {
    render(
      <RoutingPicker
        {...baseProps}
        openEvent="test:open-model"
        effortEvent="test:open-effort"
        shortcut="session.model"
        effortShortcut="session.effort"
      />,
    );
    act(() => {
      window.dispatchEvent(new CustomEvent('test:open-effort'));
    });
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('group', { name: 'Effort' }).contains(document.activeElement),
    ).toBe(true);
    expect(dialog.textContent).toContain(shortcutGlyphs('session.model'));
    expect(dialog.textContent).toContain(shortcutGlyphs('session.effort'));
    act(() => {
      window.dispatchEvent(new CustomEvent('test:open-model'));
    });
    expect(
      within(dialog).getByRole('group', { name: 'Model' }).contains(document.activeElement),
    ).toBe(true);
  });

  it('keeps a long model list inside a search box instead of a growing chip wall', () => {
    render(<RoutingPicker {...baseProps} provider="cursor" model="composer-2.5-fast" />);
    fireEvent.click(screen.getByRole('button', { name: /routing/i }));
    const search = screen.getByRole('searchbox', { name: 'Search models' });
    const list = screen.getByRole('group', { name: 'Model' });
    expect(within(list).getAllByRole('button').length).toBeGreaterThan(8);
    fireEvent.change(search, { target: { value: 'kimi' } });
    expect(within(list).getAllByRole('button')).toHaveLength(1);
    fireEvent.change(search, { target: { value: 'zzzz' } });
    expect(within(list).queryAllByRole('button')).toHaveLength(0);
    expect(list.textContent).toContain('Nothing matches');
  });

  it('writes each provider as a word beside its mark', () => {
    render(<RoutingPicker {...baseProps} />);
    fireEvent.click(screen.getByRole('button', { name: /routing/i }));
    const providerButton = screen.getByRole('button', { name: 'Cursor' });
    expect(providerButton.textContent).toBe('Cursor');
    expect(providerButton.querySelector('svg')).not.toBeNull();
  });
});
