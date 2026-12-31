// @vitest-environment node
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);

import { expect, it, vi } from 'vitest';
import { stubStoryInvoke } from '../../../store/storyHarness';
import { fixtureOf } from '../actions/testing/decideTestKit';
import type { ProjectionDraft } from './projectionFieldsOf';
import { publishToBridge } from './publishToBridge';

it('sends the whole projection when one field holds a home path', async () => {
  const publish = vi.fn(() => ({ rejected: [] }));
  stubStoryInvoke({ bridge_publish: publish });
  const draft = fixtureOf<ProjectionDraft>({
    value: {
      key: 'session:w:s',
      kind: 'session',
      fields: {
        goal: 'Move C:\\Users\\rowan\\ledger-core\\notes.md to docs',
        shortName: 'Move notes',
        projects: [{ name: 'ledger-core', branch: 'ak/notes' }],
      },
    },
  });

  await publishToBridge({ changed: [draft], removed: [], epoch: 1, seq: 1, now: 0 });

  expect(publish).toHaveBeenCalledWith(
    expect.objectContaining({
      items: [
        expect.objectContaining({
          key: 'session:w:s',
          projection: expect.objectContaining({
            goal: 'Move notes.md to docs',
            shortName: 'Move notes',
            projects: [{ name: 'ledger-core', branch: 'ak/notes' }],
          }),
        }),
      ],
    }),
  );
});
