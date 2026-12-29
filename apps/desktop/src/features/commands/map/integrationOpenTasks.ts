import { openInboxStudio } from '../../inbox/openInboxStudio';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { IntegrationArg } from './integrationArg';
import { integrationFactsOf } from './integrationFactsOf';
import { integrationSeenOf, seenWorkspaceOf } from './integrationSeenOf';
import { INTEGRATION_CHOICES, integrationToolOf } from './integrationTools';
import { SEEN_CHANGED } from './seenChanged';

const GONE = "That tool isn't available.";

const SLACK_IS_IN_TEAM = 'Slack threads are on the Team page.';

export const INTEGRATION_OPEN_TASKS: AnyVoiceCommand = commandFromStoreWrite<IntegrationArg>({
  command: {
    id: 'integration.openTasks',
    area: 'navigation',
    page: 'anywhere',
    args: { tool: { kind: 'choice', choices: INTEGRATION_CHOICES } },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['apri i task dello strumento', 'mostra i task di questo strumento'],
      en: ['open the tasks of the tool', 'show the tasks from this tool'],
      es: ['abre las tareas de la herramienta'],
      fr: ["ouvre les tâches de l'outil"],
      de: ['öffne die aufgaben des werkzeugs'],
    },
    pre: ({ args, state }) => {
      const tool = integrationToolOf({ choice: args.tool });
      if (tool === null || state.currentWorkspaceId === null) {
        return { reason: GONE };
      }
      if (tool === 'slack') {
        return { reason: SLACK_IS_IN_TEAM };
      }
      const facts = integrationFactsOf({ state, workspaceId: state.currentWorkspaceId, tool });
      return facts.isConnected ? null : { reason: `${facts.label} isn't connected.` };
    },
    seen: ({ state }) => integrationSeenOf({ currentWorkspaceId: state.currentWorkspaceId }),
    describe: ({ args }) => `Open the ${args.tool} tasks`,
    run: async ({ args, seen }) => {
      const tool = integrationToolOf({ choice: args.tool });
      const workspaceId = seenWorkspaceOf({ seen });
      if (tool === null) {
        return { isOk: false, reason: GONE };
      }
      if (workspaceId === null) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      if (tool === 'slack') {
        return { isOk: false, reason: SLACK_IS_IN_TEAM };
      }
      openInboxStudio({ workspaceId, focus: { provider: tool } });
      return { isOk: true, touched: [{ kind: 'setting', id: tool }] };
    },
  },
});
