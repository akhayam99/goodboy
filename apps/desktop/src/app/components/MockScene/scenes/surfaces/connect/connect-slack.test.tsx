// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../../registry';
import { CONNECT_SLACK_SCENES } from './connect-slack';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('the scenes of the Slack guide', () => {
  it('are there for the capture', () => {
    expect(Object.keys(MOCK_SCENES)).toEqual(
      expect.arrayContaining(Object.keys(CONNECT_SLACK_SCENES)),
    );
  });

  it.each([
    ['connect-slack-open', 'Public channels, replies and reactions are always in.'],
    ['connect-slack-paste', 'In Slack press Install to Workspace, then copy this row.'],
    ['connect-slack-app', 'This is the token of an app'],
    ['connect-slack-refused', "Slack doesn't know this key"],
    ['connect-slack-admin', 'Your admin has to say yes. You can go on with public channels.'],
    ['connect-slack-channels', '#payments-api'],
    ['connect-slack-many', '1900 more. Search to find one by name.'],
    ['connect-slack-none', 'You have joined no channel in Slack yet.'],
    ['connect-slack-failed', "Slack didn't give your channels"],
  ] as const)('draws %s', async (id, text) => {
    const Scene = CONNECT_SLACK_SCENES[id];
    render(<Scene />);

    await screen.findByText(text, undefined, WAIT);
  });
});
