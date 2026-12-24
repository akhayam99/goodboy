import type { SessionId } from '@goodboy/types';
import { openSessionTerminal } from '../../terminal/openSessionTerminal';
import { openSessionTerminalHere } from '../../terminal/openSessionTerminalHere';
import { openWorkspaceTerminal } from '../../terminal/openWorkspaceTerminal';
import { openWorkspaceTerminalAt } from '../../terminal/openWorkspaceTerminalAt';
import { terminalPlaceOf } from '../../terminal/terminalPlaceOf';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { SEEN_CHANGED } from './seenChanged';
import { seenTextOf } from './seenTextOf';
import { sessionLabelOf } from './sessionLabelOf';

type Args = {
  readonly session?: SessionId;
};

type PlaceParams = {
  readonly place: ReturnType<typeof terminalPlaceOf>;
};

const WORKSPACE_TAB = 'Open a new tab in the workspace terminal';

const placeKeyOf = ({ place }: PlaceParams): string => {
  if (place.kind === 'front') {
    return `front:${place.front.worktree.key}`;
  }
  if (place.kind === 'session') {
    return `session:${place.sessionId}`;
  }
  return place.kind === 'workspace' ? `workspace:${place.workspaceId}` : '';
};

export const TERMINAL_NEW_TAB: AnyVoiceCommand = commandFromStoreWrite<Args>({
  command: {
    id: 'terminal.newTab',
    area: 'terminal',
    page: 'anywhere',
    args: { session: { kind: 'session', isOptional: true } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['nuova scheda del terminale', 'apri un altro terminale'],
      en: ['new terminal tab', 'open another terminal'],
    },
    pre: ({ args, state }) =>
      terminalPlaceOf({ state, sessionId: args.session }).kind === 'none'
        ? { reason: 'Open a workspace first.' }
        : null,
    seen: ({ args, state }): ResolvedArgs => ({
      place: placeKeyOf({ place: terminalPlaceOf({ state, sessionId: args.session }) }),
    }),
    describe: ({ args, state }) => {
      const place = terminalPlaceOf({ state, sessionId: args.session });
      const sessionId =
        place.kind === 'front'
          ? place.front.worktree.sessionId
          : place.kind === 'session'
            ? place.sessionId
            : null;
      return sessionId === null
        ? WORKSPACE_TAB
        : `Open a new terminal tab for ${sessionLabelOf({ state, sessionId })}`;
    },
    run: async ({ args, env, seen }) => {
      const state = env.getState();
      const place = terminalPlaceOf({ state, sessionId: args.session });
      if (seenTextOf({ seen, name: 'place' }) !== placeKeyOf({ place })) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      if (place.kind === 'none') {
        return { isOk: false, reason: 'Open a workspace first.' };
      }
      if (place.kind === 'workspace') {
        await openWorkspaceTerminal({ workspaceId: place.workspaceId, isFresh: true });
        return { isOk: true, touched: [] };
      }
      if (place.kind === 'session') {
        await openSessionTerminalHere({ sessionId: place.sessionId, isFresh: true });
        return { isOk: true, touched: [{ kind: 'session', id: place.sessionId }] };
      }
      const { tab, worktree } = place.front;
      const cwd = worktree.path ?? tab.cwd;
      if (tab.owner.kind === 'workspace') {
        const tabId = openWorkspaceTerminalAt({
          state,
          workspaceId: tab.owner.workspaceId,
          cwd,
          isFresh: true,
        });
        return { isOk: true, touched: [{ kind: 'terminalTab', id: tabId }] };
      }
      openSessionTerminal({ state, sessionId: tab.owner.sessionId, cwd, isFresh: true });
      return { isOk: true, touched: [{ kind: 'session', id: tab.owner.sessionId }] };
    },
  },
});
