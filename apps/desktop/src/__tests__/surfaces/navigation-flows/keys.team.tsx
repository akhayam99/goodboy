import { screen, waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import type { WorkspaceId } from '@goodboy/types';
import { aSlackBinding } from '../../../features/integrations/slack/testing/aSlackBinding';
import {
  ADA,
  ME,
  channelOf,
  reachOf,
  said,
  threadOf,
} from '../../../features/team/rows/testing/teamFixtures';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import { teamFeedOf } from '../../../store/slices/team/teamFeedOf';
import { connectedAnthropicState } from '../../../store/storyHarness';
import { pressShortcut } from '../../helpers/pressKey';
import { type Row, WAIT, settle, useAppStore } from './harness';

const ASKED_TS = `${Math.floor(Date.now() / 1000) - 3_600}.000100`;
const pressedRows: string[] = [];

const openWorkspaceId = (): WorkspaceId => {
  const { currentWorkspaceId } = useAppStore.getState();
  if (currentWorkspaceId === null) {
    throw new Error('no workspace is open');
  }
  return currentWorkspaceId;
};

const seedTeam = (): void => {
  const workspaceId = openWorkspaceId();
  const asked = { ...said({ at: 0, by: ADA, text: `<@${ME}> can you look?` }), ts: ASKED_TS };
  const person = { source: 'slack', teamId: 'T1', userId: ME } as const;
  const channel = channelOf({
    readAt: 1,
    messages: [asked],
    threads: [threadOf({ messages: [asked] })],
  });
  useAppStore.setState({
    workspaceIntegrations: {
      [workspaceId]: [
        aSlackBinding({
          workspaceId,
          config: { followedChannels: [{ id: channel.channelId, name: channel.name }] },
        }),
      ],
    },
    slackUsers: { [workspaceId]: [] },
    refreshSlackUsers: async () => undefined,
    teamFeeds: {
      [workspaceId]: teamFeedOf({
        workspaceId,
        person,
        channels: [channel],
        threadFailures: [],
        reach: reachOf(),
        kept: {
          marks: [],
          channelReads: [{ channelId: channel.channelId, startTs: ASKED_TS, readTs: '0' }],
          agentWrites: [],
        },
        now: Date.now(),
        previous: null,
      }),
    },
    markTeamRow: async ({ kind, threadTs }) => {
      pressedRows.push(`${kind} ${threadTs}`);
      return { isOk: false, error: new Error('not saved in this test') };
    },
  });
};

export const TEAM_KEY_ROWS: ReadonlyArray<Row> = [
  {
    name: `key list.later (${shortcutGlyphs('list.later')}) on the Team page`,
    covers: ['key:list.later'],
    open: async () => {
      pressedRows.length = 0;
      seedTeam();
      useAppStore.getState().navigate({ studio: { kind: 'team' } });
      await screen.findByRole('region', { name: 'For you' }, WAIT);
      pressShortcut({ id: 'list.next', target: document.body });
      await settle();
      pressShortcut({ id: 'list.later', target: document.body });
      await settle();
    },
    lands: async () => waitFor(() => expect(pressedRows).toEqual([`later ${ASKED_TS}`]), WAIT),
  },
  {
    name: `key list.ask (${shortcutGlyphs('list.ask')}) on the Team page`,
    covers: ['key:list.ask'],
    open: async () => {
      seedTeam();
      useAppStore.getState().navigate({ studio: { kind: 'team' } });
      await screen.findByRole('region', { name: 'For you' }, WAIT);
      pressShortcut({ id: 'list.next', target: document.body });
      await settle();
      pressShortcut({ id: 'list.ask', target: document.body });
      await settle();
    },
    lands: async () => {
      await screen.findByRole('complementary', { name: 'Only you see this' }, WAIT);
    },
  },
  {
    name: `key list.look (${shortcutGlyphs('list.look')}) on the Team page`,
    covers: ['key:list.look'],
    open: async () => {
      seedTeam();
      useAppStore.setState(connectedAnthropicState());
      useAppStore.getState().navigate({ studio: { kind: 'team' } });
      await screen.findByRole('region', { name: 'For you' }, WAIT);
      pressShortcut({ id: 'list.next', target: document.body });
      await settle();
      pressShortcut({ id: 'list.look', target: document.body });
      await settle();
    },
    lands: async () => {
      await screen.findByRole('complementary', { name: 'Only you see this' }, WAIT);
    },
  },
];
