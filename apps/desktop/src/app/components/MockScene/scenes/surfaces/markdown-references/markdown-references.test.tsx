// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../../registry';
import { U31_MARKDOWN_REFERENCES_SCENES } from './markdown-references';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('the markdown references scene', () => {
  it('is registered once', () => {
    expect(MOCK_SCENES['u31-markdown-references']).toBe(
      U31_MARKDOWN_REFERENCES_SCENES['u31-markdown-references'],
    );
  });

  it('shows references as chips and keeps code literal', async () => {
    const Scene = U31_MARKDOWN_REFERENCES_SCENES['u31-markdown-references'];
    const { container } = render(<Scene />);

    expect(await screen.findByRole('button', { name: 'Open Planner' })).toBeTruthy();
    screen.getByRole('button', { name: 'Open retry.ts:42' });
    screen.getByRole('button', { name: 'Open Retry rollout plan' });
    expect(screen.queryByRole('button', { name: 'Open Archivist' })).toBeNull();
    screen.getByText('Archivist');
    expect(container.textContent).toContain('[[agent:id|label]]');
    expect(container.textContent).not.toContain('[[agent:mock-auto-planner');
  });

  it('tints the role chips by kind of work, the same for roles that share one', async () => {
    const Scene = U31_MARKDOWN_REFERENCES_SCENES['u31-markdown-references'];
    render(<Scene />);

    await screen.findByRole('button', { name: 'Open Tester' });
    const ringOf = (name: string) =>
      /ring-agent-[a-z]+\/25/.exec(
        screen.getAllByRole('button', { name: `Open ${name}` })[0]?.className ?? '',
      )?.[0];
    expect(ringOf('Tester')).toBe(ringOf('Reviewer'));
    expect(ringOf('Planner')).not.toBe(ringOf('Implementer'));
    expect(ringOf('Implementer')).not.toBe(ringOf('Tester'));
    expect(ringOf('Planner')).toBeDefined();
  });
});
