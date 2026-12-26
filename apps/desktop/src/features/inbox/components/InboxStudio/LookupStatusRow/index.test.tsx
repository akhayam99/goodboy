// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
} from '../../../../../store/storyHarness';
import type { LookupStatus } from '../../../../integrations/issueCode/lookupCopy';
import { LookupStatusRow } from './index';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'harborline' });
const MISSING: LookupStatus = {
  key: 'not-connected:linear',
  tone: 'muted',
  text: 'HBL-412 could be in Linear.',
  action: { kind: 'connect', label: 'Connect Linear', provider: 'linear' },
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await insertWorkspace({
    db: storySqlite(),
    workspace: aWorkspace({ id: WORKSPACE_ID, name: 'Harborline' }),
  });
  stubStoryInvoke({
    linear_key_proof: {
      viewer: {
        id: 'u1',
        name: 'Robin Hale',
        email: 'robin@harborline.dev',
        organization: { urlKey: 'harborline', name: 'Harborline' },
      },
      issues: [],
    },
    linear_connect: null,
  });
});

afterEach(cleanup);

describe('a lookup that misses a tool', () => {
  it('connects in place, and the lookup goes on by itself once', async () => {
    const onRetry = vi.fn();
    render(<LookupStatusRow status={MISSING} workspaceId={WORKSPACE_ID} onRetry={onRetry} />);
    fireEvent.click(
      screen.getByRole('button', { name: 'HBL-412 could be in Linear. Connect Linear' }),
    );
    const frame = screen.getByRole('region', { name: 'Connect Linear' });
    expect(onRetry).not.toHaveBeenCalled();
    fireEvent.paste(frame, { clipboardData: { getData: () => 'stand-in-key' } });

    await waitFor(() => expect(onRetry).toHaveBeenCalledOnce());
  });
});
