import type { FastEntry } from '../fastTypes';

export const CONNECTION_PATTERNS: ReadonlyArray<FastEntry> = [
  {
    commandId: 'provider.check',
    phrases: {
      it: ['controlla di nuovo il provider {provider}', 'ricontrolla il provider {provider}'],
      en: ['check the {provider} provider again', 'recheck the {provider} provider'],
    },
  },
  {
    commandId: 'provider.reauth',
    phrases: {
      it: ['accedi di nuovo al provider {provider}'],
      en: ['sign in to the {provider} provider again'],
    },
  },
  {
    commandId: 'provider.disconnect',
    phrases: {
      it: ['disconnetti il provider {provider}'],
      en: ['disconnect the {provider} provider'],
    },
  },
  {
    commandId: 'integration.check',
    phrases: {
      it: ['controlla di nuovo lo strumento {tool}'],
      en: ['check the {tool} tool again'],
    },
  },
  {
    commandId: 'integration.disconnect',
    phrases: {
      it: ['disconnetti {tool} da questo workspace'],
      en: ['disconnect {tool} from this workspace'],
    },
  },
  {
    commandId: 'integration.openTasks',
    phrases: {
      it: ['apri i task di {tool}'],
      en: ['open the {tool} tasks'],
    },
  },
];
