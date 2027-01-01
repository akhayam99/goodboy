import { teamThreadPlaceOf } from '../../../store/slices/team/teamThreadPlaceOf';
import type { AppStore } from '../../../store/store';
import { mailFactLineOf } from '../../mail/work/mailFactLineOf';
import { mailReaderModelsOf } from '../../mail/work/mailReaderModelsOf';
import { isSamePerson } from '../../team/look/isSamePerson';
import { openChannelsOf } from '../../team/look/openChannelsOf';
import type { TeamChannel } from '../../team/rows/teamSnapshot';
import { teamReader } from '../../team/teamReader';
import { NO_THREAD_READER } from '../../team/work/NO_THREAD_READER';
import { areWordsSaid } from '../areWordsSaid';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type DraftArgs = {
  readonly thread: string;
  readonly goal: string;
};

type PlaceParams = {
  readonly state: AppStore;
  readonly thread: string;
};

const MAX_NAME = 60;
const NO_WORKSPACE = 'Open a workspace first.';
const ELSEWHERE = 'That thread is in another workspace.';
const CLOSED =
  'Fido answers only in public channels you follow. Ask for the draft in the thread itself.';
const NO_ANSWER = "Slack doesn't answer now. Try again in a minute.";
const CHANGED = 'Slack was connected again in the meantime. Ask again.';

const openChannelOf = ({ state, thread }: PlaceParams): TeamChannel | null => {
  const place = teamThreadPlaceOf({ key: thread });
  if (place === null) {
    return null;
  }
  return (
    openChannelsOf({ state, workspaceId: place.workspaceId }).find(
      ({ channelId }) => channelId === place.channelId,
    ) ?? null
  );
};

const refusalOf = ({ state, thread }: PlaceParams): string | null => {
  const { currentWorkspaceId: workspaceId } = state;
  if (workspaceId === null) {
    return NO_WORKSPACE;
  }
  if (teamThreadPlaceOf({ key: thread })?.workspaceId !== workspaceId) {
    return ELSEWHERE;
  }
  if (openChannelOf({ state, thread }) === null) {
    return CLOSED;
  }
  return mailReaderModelsOf({ state, workspaceId }).length === 0 ? NO_THREAD_READER : null;
};

export const TEAM_DRAFT_REPLY: AnyVoiceCommand = commandFromStoreWrite<DraftArgs>({
  command: {
    id: 'team.draftReply',
    area: 'slack',
    page: 'anywhere',
    args: { thread: { kind: 'thread' }, goal: { kind: 'text' } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    isHeldAfterOutsideText: true,
    phrases: {
      it: ['rispondi al thread che va bene venerdì', 'scrivi una bozza di risposta su Slack'],
      en: ['reply to the thread that Friday works', 'draft a reply in Slack'],
      es: ['responde al hilo que el viernes va bien'],
      fr: ['réponds au fil que vendredi convient'],
      de: ['antworte im Thread, dass Freitag passt'],
    },
    pre: ({ args, state }) => {
      if (args.goal.trim() === '') {
        return { reason: 'Say what the reply should say.' };
      }
      const reason = refusalOf({ state, thread: args.thread });
      return reason === null ? null : { reason };
    },
    isSaid: ({ args, said }) => areWordsSaid({ text: args.goal, said }),
    describe: ({ args, state }) => {
      const channel = openChannelOf({ state, thread: args.thread });
      return channel === null
        ? 'Open a draft reply in Slack'
        : `Open a draft reply in #${mailFactLineOf({ text: channel.name, max: MAX_NAME })}`;
    },
    quote: ({ args }) => args.goal.trim(),
    run: async ({ args: { thread, goal }, env }) => {
      const reason = refusalOf({ state: env.getState(), thread });
      const place = teamThreadPlaceOf({ key: thread });
      if (reason !== null || place === null) {
        return { isOk: false, reason: reason ?? CLOSED };
      }
      const { workspaceId, channelId, threadTs } = place;
      const answer = await teamReader
        .publicChannels({ workspaceId, channelIds: [channelId] })
        .catch(() => 'failed' as const);
      if (answer === 'failed' || answer?.unsureIds.includes(channelId) === true) {
        return { isOk: false, reason: NO_ANSWER };
      }
      const state = env.getState();
      const late = refusalOf({ state, thread });
      if (late !== null) {
        return { isOk: false, reason: late };
      }
      if (!isSamePerson({ one: state.teamFeeds[workspaceId]?.person, other: answer })) {
        return { isOk: false, reason: CHANGED };
      }
      if (answer?.publicIds.includes(channelId) !== true) {
        return { isOk: false, reason: CLOSED };
      }
      state.askTeamDraft({ workspaceId, channelId, threadTs, goal: goal.trim() });
      state.navigate({ studio: { kind: 'team', thread: { channelId, threadTs } } });
      return { isOk: true, touched: [] };
    },
  },
});
