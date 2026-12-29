import type { ProjectId, SessionId } from '@goodboy/types';
import { runnableOfSaved } from '../../scripts/runnableOfSaved';
import { clearLineOf } from '../../terminal/clearLineOf';
import { openSessionTerminal } from '../../terminal/openSessionTerminal';
import { openWorkspaceTerminalAt } from '../../terminal/openWorkspaceTerminalAt';
import { startScriptRun } from '../../terminal/startScriptRun';
import { invokeTerminalWrite } from '../../terminal/terminal';
import { stringToBase64 } from '../../terminal/terminalDriver';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { refreshWorkspaceTerminals } from './refreshWorkspaceTerminals';
import { SEEN_CHANGED } from './seenChanged';
import { seenTextOf } from './seenTextOf';
import { terminalRunLineOf } from './terminalRunLineOf';
import { terminalRunTargetOf } from './terminalRunTargetOf';

type Args = {
  readonly session?: SessionId;
  readonly project?: ProjectId;
  readonly command: string;
};

const LINE_KILL = '\u0015';

export const TERMINAL_RUN: AnyVoiceCommand = commandFromStoreWrite<Args>({
  command: {
    id: 'terminal.run',
    area: 'terminal',
    page: 'anywhere',
    args: {
      session: { kind: 'session', isOptional: true, isScreenDefault: true },
      project: { kind: 'project', isOptional: true },
      command: { kind: 'text' },
    },
    effect: 'write',
    risk: 'confirm',
    undo: 'none',
    verb: 'Run',
    phrases: {
      it: ['lancia pnpm test con filtro retry in payments-api', 'esegui nel terminale'],
      en: ['run cargo test in ledger-core', 'run this in the terminal'],
    },
    prepare: refreshWorkspaceTerminals,
    pre: ({ args, state }) => {
      const target = terminalRunTargetOf({ state, args });
      return target.isFound ? null : { reason: target.reason };
    },
    seen: ({ args, state }): ResolvedArgs => {
      const target = terminalRunTargetOf({ state, args });
      return target.isFound
        ? {
            place: target.placeKey,
            mount: target.mount?.mountId ?? '',
            folder: target.folder ?? '',
            line: terminalRunLineOf({ target }),
          }
        : {};
    },
    describe: ({ args, state }) => {
      const target = terminalRunTargetOf({ state, args });
      if (!target.isFound) {
        return 'Run a command in the terminal';
      }
      const line = terminalRunLineOf({ target });
      if (target.place.kind === 'tab') {
        const opened = target.folder === null ? '' : ` (opened in ${target.folder})`;
        return `Run \`${line}\` in the terminal tab ${target.place.label}${opened}. It can't be undone.`;
      }
      return `Run \`${line}\` in ${target.projectName} (${target.folder ?? ''}). It can't be undone.`;
    },
    run: async ({ args, env, seen }) => {
      await refreshWorkspaceTerminals({ env });
      const state = env.getState();
      const target = terminalRunTargetOf({ state, args });
      if (!target.isFound) {
        return { isOk: false, reason: target.reason };
      }
      if (
        seenTextOf({ seen, name: 'place' }) !== target.placeKey ||
        seenTextOf({ seen, name: 'mount' }) !== (target.mount?.mountId ?? '') ||
        seenTextOf({ seen, name: 'folder' }) !== (target.folder ?? '') ||
        seenTextOf({ seen, name: 'line' }) !== terminalRunLineOf({ target })
      ) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      const { place } = target;
      if (place.kind === 'tab') {
        await invokeTerminalWrite(
          place.tab.id,
          stringToBase64({ value: `${clearLineOf({ keys: LINE_KILL })}${target.line}\r` }),
        );
        return { isOk: true, touched: [{ kind: 'terminalTab', id: place.tab.id }] };
      }
      if (place.kind === 'workspace') {
        const tabId = openWorkspaceTerminalAt({
          state,
          workspaceId: place.workspaceId,
          cwd: target.folder,
          isFresh: true,
          prefill: `${target.line}\r`,
        });
        return { isOk: true, touched: [{ kind: 'terminalTab', id: tabId }] };
      }
      if (target.saved !== null && target.mount !== null && target.folder !== null) {
        startScriptRun({
          state,
          sessionId: place.sessionId,
          cwd: target.folder,
          script: runnableOfSaved({ script: target.saved }),
          mountId: target.mount.mountId,
          projectName: target.projectName,
        });
        return { isOk: true, touched: [{ kind: 'session', id: place.sessionId }] };
      }
      openSessionTerminal({
        state,
        sessionId: place.sessionId,
        cwd: target.folder,
        prefill: `${target.line}\r`,
        isFresh: true,
      });
      return { isOk: true, touched: [{ kind: 'session', id: place.sessionId }] };
    },
  },
});
