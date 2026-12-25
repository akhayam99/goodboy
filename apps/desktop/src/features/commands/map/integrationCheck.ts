import { formatError } from '@goodboy/ui';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { IntegrationArg } from './integrationArg';
import { integrationFactsOf } from './integrationFactsOf';
import { integrationSeenOf, seenWorkspaceOf } from './integrationSeenOf';
import { INTEGRATION_CHOICES, integrationToolOf } from './integrationTools';
import { SEEN_CHANGED } from './seenChanged';

const GONE = "That tool isn't available.";

export const INTEGRATION_CHECK: AnyVoiceCommand = commandFromStoreWrite<IntegrationArg>({
  command: {
    id: 'integration.check',
    area: 'navigation',
    page: 'anywhere',
    args: { tool: { kind: 'choice', choices: INTEGRATION_CHOICES } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['controlla di nuovo la connessione allo strumento', 'ricontrolla lo strumento'],
      en: ['check the tool connection again', 'recheck the tool'],
      es: ['comprueba la herramienta de nuevo'],
      fr: ["revérifie l'outil"],
      de: ['prüfe das werkzeug erneut'],
    },
    pre: ({ args, state }) => {
      const tool = integrationToolOf({ choice: args.tool });
      if (tool === null || state.currentWorkspaceId === null) {
        return { reason: GONE };
      }
      const facts = integrationFactsOf({ state, workspaceId: state.currentWorkspaceId, tool });
      return facts.isConnected ? null : { reason: `${facts.label} isn't connected.` };
    },
    seen: ({ state }) => integrationSeenOf({ currentWorkspaceId: state.currentWorkspaceId }),
    describe: ({ args }) => `Check ${args.tool} again`,
    run: async ({ args, env, seen }) => {
      const tool = integrationToolOf({ choice: args.tool });
      const workspaceId = seenWorkspaceOf({ seen });
      if (tool === null) {
        return { isOk: false, reason: GONE };
      }
      if (workspaceId === null) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      const state = env.getState();
      const facts = integrationFactsOf({ state, workspaceId, tool });
      if (!facts.isConnected) {
        return { isOk: false, reason: `${facts.label} isn't connected.` };
      }
      if (tool === 'github') {
        await state.refreshGithubStatus();
        return { isOk: true, touched: [{ kind: 'setting', id: tool }] };
      }
      if (facts.credentialId === null) {
        return { isOk: false, reason: GONE };
      }
      try {
        await state.checkIntegrationKey({ workspaceId, credentialId: facts.credentialId });
      } catch (error) {
        return { isOk: false, reason: formatError(error) };
      }
      const status = env.getState().integrationKeyChecks[facts.credentialId]?.status;
      if (status === 'refused') {
        return { isOk: false, reason: `${facts.label} no longer accepts its key.` };
      }
      if (status === 'missing') {
        return { isOk: false, reason: `The ${facts.label} key is missing.` };
      }
      return { isOk: true, touched: [{ kind: 'setting', id: tool }] };
    },
  },
});
