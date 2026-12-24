// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { describe, expect, it, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import { escapeLadder } from '../../features/session/escapeLadder';
import { installSceneJourney } from './sceneJourney';

const journey = installSceneJourney();

describe('journey: session tabs, the back button and Esc', () => {
  it('opens an older run on the Overview, and Esc stays on a tab page', async () => {
    await journey.mount({ name: 'u27-breadcrumbs-after-run-light' });
    expect(journey.view().target).toBeNull();
    expect(journey.view().lens).toBeNull();

    act(() => escapeLadder({}));
    await journey.settle();

    expect(journey.view().lens).toBeNull();
    expect(journey.selectedTabOf()).toBe('Overview');
  });

  it('has no Changes tab on a session with more than one branch', async () => {
    await journey.mount({ name: 'ux39-p10-session' });

    expect(journey.tabsOf()).toEqual(['Overview', 'Runs', 'Artifacts', 'Context']);
    expect(screen.queryByRole('tab', { name: /Changes/ })).toBeNull();
  });

  it('says on the back button of an artifact the page that was before it, and lands there', async () => {
    await journey.mount({ name: 'u27-breadcrumbs-after-artifact-light' });

    expect(journey.backWordOf()).toBe('Back to Overview');
    expect(journey.view().target?.kind).toBe('artifact');

    await journey.clickButton({ name: 'Back to Overview' });

    expect(journey.view().target).toBeNull();
    expect(journey.selectedTabOf()).toBe('Overview');
  });
});
