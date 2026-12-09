// @vitest-environment happy-dom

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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DockIntakeHost, type DockIntakeStart } from '@goodboy/ui';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import { ToolRailFrame } from './ToolRailFrame';

const started: Array<DockIntakeStart> = [];
const source = {
  start: (params: DockIntakeStart) => {
    started.push(params);
  },
  lift: () => undefined,
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  started.splice(0, started.length);
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
});

describe('the right rail as a drag source', () => {
  it('lifts the tool under the pointer into the dock drag, closed or open', () => {
    render(
      <DockIntakeHost source={source}>
        <ToolRailFrame sessionId={null} terminalSignal={null} />
      </DockIntakeHost>,
    );

    fireEvent.pointerDown(screen.getByTestId('pane-toggle-monitoring'), { button: 0 });

    expect(started.map((start) => start.intake.key)).toEqual(['monitoring']);
    expect(started[0]?.intake.isOpen).toBe(false);
  });

  it('starts no drag with a secondary button or without a dock to drop in', () => {
    const { unmount } = render(
      <DockIntakeHost source={source}>
        <ToolRailFrame sessionId={null} terminalSignal={null} />
      </DockIntakeHost>,
    );
    fireEvent.pointerDown(screen.getByTestId('pane-toggle-monitoring'), { button: 2 });
    unmount();
    render(<ToolRailFrame sessionId={null} terminalSignal={null} />);
    fireEvent.pointerDown(screen.getByTestId('pane-toggle-monitoring'), { button: 0 });

    expect(started).toEqual([]);
  });
});
