import type { IntegrationBinding, TeamPerson } from '@goodboy/types';
import { useCallback, useEffect, useState } from 'react';
import { teamWayKeyOf } from '../../../../../../features/team/way/teamWayKeyOf';
import { teamWayValueOf } from '../../../../../../features/team/way/teamWayValueOf';
import { useAppStore } from '../../../../../../store';
import { ConnectionsFrame } from '../../audit/ConnectionsFrame';
import { payloadParams } from '../../audit/ipcPayload';
import { SETTINGS_PROVIDERS, SETTINGS_WORKSPACE_ID } from '../../audit/settingsSeed';
import { useSceneClicks } from '../../audit/useSceneClicks';
import { BRAND_BINDINGS, seedBrandSettings } from '../../brand/settingsBrandSeed';
import { mockSceneIpc } from '../../mockSceneIpc';
import { installSceneTeam } from '../../team/installSceneTeam';
import { sceneChannel } from '../../team/sceneChannel';
import { sceneMessage } from '../../team/sceneMessage';

type Props = {
  readonly count: number;
  readonly note?: 'usual' | 'long' | 'none';
  readonly outcome?: 'slow' | 'failed' | null;
};

type WithPersonParams = {
  readonly binding: IntegrationBinding;
};

const CHANNEL = { id: 'mock-way-channel', name: 'payments-api' };
const PERSON: TeamPerson = { source: 'slack', teamId: 'mock-way-team', userId: 'mock-way-robin' };
const WAY_KEY = teamWayKeyOf({ person: PERSON });
const USUAL = [
  'Short messages, one or two sentences, mostly in lower case and with no full stop at the end. Informal and warm, with no greeting.',
  'Thanks in one word. Uses :raised_hands: and :eyes:, one at a time and at the end.',
  'Writes English in shared channels and Italian with a few people. Keeps technical words in English in both.',
  'Often says "on it", "will ping you when it lands" and "ci penso io".',
].join(' ');
const LONG = [
  USUAL,
  'Answers a question with the fact first and the reason after it. Breaks a longer message in lines instead of paragraphs, and puts names of files and branches in code.',
  'Asks one thing at a time, with no extra marks.',
].join(' ');
const NOTES = { usual: USUAL, long: LONG, none: '' } as const;
const NO_CLICKS: ReadonlyArray<string> = [];
const LEARN: ReadonlyArray<string> = ['Learn again'];
const FIRST: ReadonlyArray<string> = ['Write like me'];

const withPerson = ({ binding }: WithPersonParams): IntegrationBinding =>
  binding.provider === 'slack'
    ? {
        ...binding,
        config: {
          ...binding.config,
          teamId: PERSON.teamId,
          userId: PERSON.userId,
          followedChannels: [CHANNEL],
        },
      }
    : binding;

export const SlackWayScene = ({ count, note = 'none', outcome = null }: Props) => {
  const [isReady, setIsReady] = useState(false);
  const text = NOTES[note];
  const verbs = text === '' ? FIRST : LEARN;
  const seed = useCallback((): void => {
    seedBrandSettings();
    mockSceneIpc((command, payload) => {
      if (command === 'db_select' && payloadParams({ payload })[0] === WAY_KEY) {
        const value = useAppStore.getState().settings[WAY_KEY];
        return value === undefined ? [] : [{ key: WAY_KEY, value, updated_at: 0 }];
      }
      if (command !== 'summarize_session') {
        return undefined;
      }
      return outcome === 'slow'
        ? new Promise(() => undefined)
        : { stdout: '', stderr: '', exitCode: 1 };
    });
    const seconds = Math.floor(Date.now() / 1000);
    installSceneTeam({
      workspaceId: SETTINGS_WORKSPACE_ID,
      person: PERSON,
      people: [],
      channels: [
        sceneChannel({
          channelId: CHANNEL.id,
          name: CHANNEL.name,
          threads: Array.from({ length: count }, (_, index) => ({
            head: sceneMessage({
              ts: `${seconds - index * 600}.000100`,
              by: PERSON.userId,
              text: 'on it, will ping you when it lands',
            }),
          })),
        }),
      ],
      channelReads: [],
    });
    useAppStore.setState((state) => ({
      providers: SETTINGS_PROVIDERS,
      providerLimits: {},
      workspaceIntegrations: {
        [SETTINGS_WORKSPACE_ID]: BRAND_BINDINGS.map((binding) => withPerson({ binding })),
      },
      settings: {
        ...state.settings,
        ...(text !== '' && { [WAY_KEY]: teamWayValueOf({ text }) }),
      },
      slackChannels: {
        [SETTINGS_WORKSPACE_ID]: {
          channels: [{ ...CHANNEL, memberCount: 14, isMember: true, kind: 'public', topic: null }],
          loading: false,
          error: null,
        },
      },
      refreshSlackChannels: async () => undefined,
      loadSetting: useAppStore.getInitialState().loadSetting,
    }));
  }, [count, outcome, text]);
  useEffect(() => setIsReady(true), []);
  useSceneClicks({
    isReady,
    labels: outcome === null ? NO_CLICKS : verbs,
    selector: 'button:not(:disabled)',
    match: 'contains',
    intervalMs: 300,
  });
  return <ConnectionsFrame focus={{ kind: 'tool', tool: 'slack' }} seed={seed} />;
};
