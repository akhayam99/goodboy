import {
  brandId,
  type ProjectScript,
  type ProjectScriptId,
  type WorkspaceId,
} from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type ScriptArgs = {
  readonly script: ProjectScriptId;
};

type FindParams = {
  readonly state: AppStore;
  readonly scriptId: string;
};

type Found = {
  readonly workspaceId: WorkspaceId;
  readonly script: ProjectScript;
};

const GONE = 'That saved command is gone.';

const savedOf = ({ state, scriptId }: FindParams): Found | null => {
  for (const [workspaceId, scripts] of Object.entries(state.projectScripts)) {
    const script = (scripts ?? []).find((candidate) => candidate.id === scriptId);
    if (script !== undefined) {
      return { workspaceId: brandId<WorkspaceId>({ value: workspaceId }), script };
    }
  }
  return null;
};

export const SAVED_COMMAND_DELETE: AnyVoiceCommand = commandFromStoreWrite<ScriptArgs>({
  command: {
    id: 'savedCommand.delete',
    area: 'terminal',
    page: 'anywhere',
    args: { script: { kind: 'script' } },
    effect: 'delete',
    risk: 'confirm',
    verb: 'Delete command',
    undo: 'none',
    phrases: {
      it: ['cancella il comando salvato'],
      en: ['delete the saved command'],
      es: ['borra el comando guardado'],
      fr: ['supprime la commande enregistrée'],
      de: ['lösch den gespeicherten Befehl'],
    },
    pre: ({ args, state }) =>
      savedOf({ state, scriptId: args.script }) === null ? { reason: GONE } : null,
    confirmNow: ({ args, state }) => {
      const name = savedOf({ state, scriptId: args.script })?.script.name ?? 'the command';
      return {
        text: `Delete ${name}? The command leaves the saved commands of this project.`,
        verb: 'Delete command',
      };
    },
    describe: ({ args, state }) =>
      `Delete the saved command ${savedOf({ state, scriptId: args.script })?.script.name ?? ''}`.trim(),
    run: async ({ args, env }) => {
      const found = savedOf({ state: env.getState(), scriptId: args.script });
      if (found === null) {
        return { isOk: false, reason: GONE };
      }
      try {
        await env.getState().deleteScript(found.script.id, found.workspaceId);
      } catch {
        return {
          isOk: false,
          reason: `Couldn't delete ${found.script.name}. The command is still saved.`,
        };
      }
      return { isOk: true, touched: [{ kind: 'script', id: found.script.id }] };
    },
  },
});
