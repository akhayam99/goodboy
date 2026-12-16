import { canTestConnection } from '../../providers/components/ProviderStudio/ProviderPage/AccountGroup/ConnectionTest/canTestConnection';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { ProviderArg } from './providerArg';
import { PROVIDER_CHOICES, providerIdOf } from './providerChoices';
import { providerFactsOf } from './providerFactsOf';

const GONE = "That provider isn't available.";

export const PROVIDER_CHECK: AnyVoiceCommand = commandFromStoreWrite<ProviderArg>({
  command: {
    id: 'provider.check',
    area: 'navigation',
    page: 'anywhere',
    args: { provider: { kind: 'choice', choices: PROVIDER_CHOICES } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['controlla di nuovo il provider', 'ricontrolla la connessione del provider'],
      en: ['check the provider again', 'recheck the provider connection'],
      es: ['comprueba el proveedor de nuevo'],
      fr: ['revérifie le fournisseur'],
      de: ['prüfe den anbieter erneut'],
    },
    pre: ({ args, state }) => {
      const id = providerIdOf({ choice: args.provider });
      const facts = id === null ? null : providerFactsOf({ state, id });
      if (facts === null) {
        return { reason: GONE };
      }
      return facts.isChecking ? { reason: `${facts.label} is already being checked.` } : null;
    },
    describe: ({ args }) =>
      `Check ${providerIdOf({ choice: args.provider }) === null ? 'the provider' : args.provider} again`,
    run: async ({ args, env }) => {
      const id = providerIdOf({ choice: args.provider });
      if (id === null) {
        return { isOk: false, reason: GONE };
      }
      await env.getState().checkProviderAvailability({ isFresh: true });
      if (canTestConnection({ providerId: id })) {
        await env.getState().testProviderConnection({ providerId: id });
      }
      return { isOk: true, touched: [{ kind: 'setting', id }] };
    },
  },
});
