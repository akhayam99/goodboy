// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ComposerRoutingPicker } from './ComposerRoutingPicker';

type ComposerRouting = ComponentProps<typeof ComposerRoutingPicker>['routing'];

const routingOn = ({
  modelId,
  isOverridden = false,
}: {
  readonly modelId: string;
  readonly isOverridden?: boolean;
}): ComposerRouting => ({
  effectiveProvider: 'anthropic',
  effectiveModelId: modelId,
  effectiveEffort: 'medium',
  connectedProviderIds: ['anthropic'],
  allowOverride: true,
  isOverridden,
  referenceProvider: 'anthropic',
  referenceModel: 'claude-opus-5',
  referenceEffort: 'medium',
  onSelectRoute: vi.fn(),
  onResetTurnOverride: vi.fn(),
});

const trigger = (): HTMLElement => screen.getByRole('button', { name: /^Model routing:/ });

afterEach(() => {
  cleanup();
});

describe('the composer model chip', () => {
  it('names the model the next turn will use, never a bare Model word', () => {
    render(<ComposerRoutingPicker routing={routingOn({ modelId: 'claude-opus-5' })} />);

    expect(trigger().textContent).toContain('Opus 5');
    expect(trigger().textContent).not.toMatch(/^Model/);
    expect(trigger().textContent).not.toContain('Next turn');
    expect(trigger().querySelector('svg')).not.toBeNull();
  });

  it('shows no reset control while the next turn uses the reference model', () => {
    render(<ComposerRoutingPicker routing={routingOn({ modelId: 'claude-opus-5' })} />);

    expect(trigger().textContent).not.toContain('pinned');
    expect(trigger().querySelector('[data-routing-changed]')).toBeNull();
  });

  it('keeps the model and the pin in the accessible name whatever the toolbar hides', () => {
    render(
      <ComposerRoutingPicker
        routing={routingOn({ modelId: 'claude-sonnet-5', isOverridden: true })}
      />,
    );

    expect(trigger().getAttribute('aria-label')).toContain('Sonnet 5');
    expect(trigger().getAttribute('aria-label')).toContain('not the default');
    expect(trigger().querySelector('svg')).not.toBeNull();
  });

  it('names the picked model, marks it with a dot and offers Use default when overridden', () => {
    render(
      <ComposerRoutingPicker
        routing={routingOn({ modelId: 'claude-sonnet-5', isOverridden: true })}
      />,
    );

    expect(trigger().textContent).toContain('Sonnet 5');
    expect(trigger().textContent).not.toContain('pinned');
    expect(trigger().querySelector('[data-routing-changed]')).not.toBeNull();
    fireEvent.click(trigger());
    expect(screen.getByRole('dialog').textContent).toContain('Default: Claude · Opus 5 · Medium');
    screen.getByRole('button', { name: 'Use default' });
  });
});
