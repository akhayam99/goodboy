import { lookKeyOf } from '../../../shared/dock/lookKeyOf';
import { openAsks } from '../../../shared/dock/openAsks';
import { teamThreadPlaceOf } from '../../../store/slices/team/teamThreadPlaceOf';
import type { AppStore } from '../../../store/store';
import { mailFactLineOf } from '../../mail/work/mailFactLineOf';
import type { Blocked } from '../blocked';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { otherKindOf } from './otherKindOf';

type LookArgs = { readonly about?: string };

type BlockedParams = LookArgs & { readonly said: string | undefined };

type NameParams = {
  readonly about: string;
  readonly state: AppStore;
};

const THIS_THREAD = 'Look into this thread';
const THREAD_ASK = 'thread:';
const MAX_NAME = 80;
const NOTHING_OPEN = 'No Slack thread is open, so nothing was started.';
const ONLY_THREADS = 'Only a Slack thread can be looked into. Open one first.';
const GONE = "That thread isn't open anymore, so nothing was started.";

const blockedOf = ({ about, said }: BlockedParams): Blocked | null => {
  if (about === undefined) {
    return { reason: NOTHING_OPEN };
  }
  const other = otherKindOf({
    about,
    said,
    ending: 'nothing was started',
    isAnywhere: true,
  });
  return other === null && !about.startsWith(THREAD_ASK) ? { reason: ONLY_THREADS } : other;
};

const lookedThreadNameOf = ({ about, state }: NameParams): string => {
  const place = teamThreadPlaceOf({ key: about.slice(THREAD_ASK.length) });
  const channel =
    place === null
      ? undefined
      : state.teamFeeds[place.workspaceId]?.channels.find(
          ({ channelId }) => channelId === place.channelId,
        );
  if (channel === undefined) {
    return THIS_THREAD;
  }
  switch (channel.kind) {
    case 'public':
      return `${THIS_THREAD} in #${mailFactLineOf({ text: channel.name, max: MAX_NAME })}`;
    case 'private':
      return `${THIS_THREAD} in a private channel`;
    case 'direct':
    case 'group':
      return 'Look into this direct message';
    default: {
      const exhaustive: never = channel.kind;
      return exhaustive;
    }
  }
};

export const LIST_LOOK: AnyVoiceCommand = commandFromStoreWrite<LookArgs>({
  command: {
    id: 'list.look',
    area: 'slack',
    page: 'anywhere',
    args: { about: { kind: 'text', isOptional: true, fromScreen: 'askKey' } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: [
        'indaga su questo thread',
        'indaga su questo bug',
        'cerca la causa di questo bug',
        'cerca nel codice la causa di questo bug',
        'analizza questo thread',
      ],
      en: [
        'look into this',
        'look into this thread',
        'look into this bug',
        'find the cause of this bug',
        'find the cause of this bug in the code',
      ],
      es: ['investiga este error'],
      fr: ['cherche la cause de ce bug'],
      de: ['untersuche diesen Fehler'],
    },
    pre: ({ args: { about }, said }) => blockedOf({ ...(about !== undefined && { about }), said }),
    describe: ({ args: { about }, state }) =>
      about === undefined ? THIS_THREAD : lookedThreadNameOf({ about, state }),
    run: async ({ args: { about } }) => {
      if (about === undefined) {
        return { isOk: false, reason: NOTHING_OPEN };
      }
      const look = openAsks.of({ key: lookKeyOf({ askKey: about }) });
      if (look === null) {
        return { isOk: false, reason: GONE };
      }
      const refusal = await look.press({ question: null });
      return refusal === null
        ? { isOk: true, touched: [] }
        : { isOk: false, reason: refusal.reason };
    },
  },
});
