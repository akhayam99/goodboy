import { integrationLabel } from '../../../shared/utils/integrationLabel';
import { disconnectDescriptionOf } from '../../integrations/disconnectDescriptionOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { IntegrationArg } from './integrationArg';
import { integrationFactsOf } from './integrationFactsOf';
import { integrationSeenOf, seenWorkspaceOf } from './integrationSeenOf';
import { INTEGRATION_CHOICES, integrationToolOf } from './integrationTools';
import { SEEN_CHANGED } from './seenChanged';

const GONE = "That tool isn't available.";

export const INTEGRATION_DISCONNECT: AnyVoiceCommand = commandFromStoreWrite<IntegrationArg>({
  command: {
    id: 'integration.disconnect',
    area: 'integrations',
    page: 'anywhere',
    args: { tool: { kind: 'choice', choices: INTEGRATION_CHOICES } },
    effect: 'delete',
    risk: 'confirm',
    undo: 'none',
    verb: 'Disconnect',
    phrases: {
      it: ['disconnetti lo strumento da questo workspace', 'scollega lo strumento'],
      en: ['disconnect the tool from this workspace', 'remove the tool connection'],
      es: ['desconecta la herramienta de este workspace'],
      fr: ["déconnecte l'outil de ce workspace"],
      de: ['trenne das werkzeug von diesem workspace'],
    },
    pre: ({ args, state }) => {
      const tool = integrationToolOf({ choice: args.tool });
      if (tool === null || state.currentWorkspaceId === null) {
        return { reason: GONE };
      }
      if (tool === 'github') {
        return { reason: 'GitHub is disconnected from its settings page.' };
      }
      const facts = integrationFactsOf({ state, workspaceId: state.currentWorkspaceId, tool });
      return facts.isConnected ? null : { reason: `${facts.label} isn't connected.` };
    },
    seen: ({ state }) => integrationSeenOf({ currentWorkspaceId: state.currentWorkspaceId }),
    describe: ({ args, state }) => {
      const tool = integrationToolOf({ choice: args.tool });
      const workspace = state.workspaces.find(
        (candidate) => candidate.id === state.currentWorkspaceId,
      );
      const place = workspace === undefined ? 'this workspace' : workspace.name;
      return tool === null || tool === 'github'
        ? 'Disconnect the tool'
        : `Disconnect ${integrationLabel({ provider: tool })} from ${place}. ${disconnectDescriptionOf({ provider: tool })}`;
    },
    run: async ({ args, env, seen }) => {
      const tool = integrationToolOf({ choice: args.tool });
      const workspaceId = seenWorkspaceOf({ seen });
      if (tool === null || tool === 'github') {
        return { isOk: false, reason: GONE };
      }
      if (workspaceId === null) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      const state = env.getState();
      if (!integrationFactsOf({ state, workspaceId, tool }).isConnected) {
        return { isOk: false, reason: 'That tool is already disconnected.' };
      }
      await state.disconnectIntegration({ workspaceId, provider: tool });
      return { isOk: true, touched: [{ kind: 'setting', id: tool }] };
    },
  },
});
