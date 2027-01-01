// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../store/storyHarness';
import { GitLaterScene, type GitLaterState } from './GitLaterScene';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

type MountParams = {
  readonly state: GitLaterState;
};

const mount = ({ state }: MountParams) => render(<GitLaterScene theme="light" state={state} />);

const gitBand = async () => screen.findByRole('group', { name: 'acme-web, git' }, WAIT);

describe('the git later scenes', () => {
  it('none offers Track with git on a code folder', async () => {
    mount({ state: 'none' });

    const band = await gitBand();
    within(band).getByRole('button', { name: 'Track with git' });
    within(band).getByRole('button', { name: 'Publish' });
  });

  it('review lists the first commit with secrets left out', async () => {
    mount({ state: 'review' });

    const flow = await screen.findByRole('region', { name: 'Track acme-web with git' }, WAIT);
    expect(within(flow).getByText('214 files in the first commit')).toBeDefined();
    expect(within(flow).getByText('looks like secrets, always left out')).toBeDefined();
    expect(within(flow).getByRole('button', { name: 'Make the first commit' })).toBeDefined();
  });

  it('tracked stays in the folder and offers Publish', async () => {
    mount({ state: 'tracked' });

    const band = await gitBand();
    within(band).getByText('In the folder');
    within(band).getByRole('button', { name: 'Publish' });
    within(band).getByRole('button', { name: 'Work on branches' });
  });

  it('local offers Publish and the way back for a repository that is not online', async () => {
    mount({ state: 'local' });

    const band = await gitBand();
    within(band).getByText('On branches');
    within(band).getByRole('button', { name: 'Keep editing in place' });
  });

  it('empty offers git for a repository with nothing in it', async () => {
    mount({ state: 'empty' });

    const band = await gitBand();
    within(band).getByText('No commits yet.');
    within(band).getByRole('button', { name: 'Track with git' });
  });

  it('publish waits for a visibility before it can go', async () => {
    mount({ state: 'publish' });

    const panel = await screen.findByRole('region', { name: 'Publish acme-web' }, WAIT);
    await within(panel).findByText(/214 files/, undefined, WAIT);
    expect(within(panel).queryByRole('button', { name: 'Publish' })).toBeNull();
  });

  it('publish-secret names the file and offers no way to publish', async () => {
    mount({ state: 'publish-secret' });

    const panel = await screen.findByRole('region', { name: 'Publish acme-web' }, WAIT);
    await within(panel).findByText('1 file in earlier commits may hold a secret', undefined, WAIT);
    expect(within(panel).queryByRole('button', { name: 'Publish' })).toBeNull();
  });

  it('publish-looks says near the buttons how many files wait for a look', async () => {
    mount({ state: 'publish-looks' });

    const panel = await screen.findByRole('region', { name: 'Publish acme-web' }, WAIT);
    await within(panel).findByText(
      '12 files in earlier commits may hold a secret',
      undefined,
      WAIT,
    );
    await within(panel).findByText('12 files to look at.', undefined, WAIT);
  });

  it('publish-key shows only the file that holds the key', async () => {
    mount({ state: 'publish-key' });

    const panel = await screen.findByRole('region', { name: 'Publish acme-web' }, WAIT);
    await within(panel).findByText('1 file in earlier commits holds a key', undefined, WAIT);
    expect(within(panel).queryByText(/may hold a secret/)).toBeNull();
  });

  it('publish-key-waits asks to take the key out of the file', async () => {
    mount({ state: 'publish-key-waits' });

    const panel = await screen.findByRole('region', { name: 'Publish acme-web' }, WAIT);
    await within(panel).findByRole('button', { name: 'Check again' }, WAIT);
  });

  it('publish-failed offers Retry after a push that did not go', async () => {
    mount({ state: 'publish-failed' });

    await screen.findByRole('button', { name: 'Retry' }, WAIT);
  });

  it('missing offers to choose the folder', async () => {
    mount({ state: 'missing' });

    await screen.findByRole('button', { name: 'Choose folder' }, WAIT);
    expect(screen.queryByRole('button', { name: 'Track with git' })).toBeNull();
  });
});
