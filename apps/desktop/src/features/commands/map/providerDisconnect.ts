import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { ProviderArg } from './providerArg';
import { PROVIDER_CHOICES, providerIdOf } from './providerChoices';
import { providerFactsOf } from './providerFactsOf';

const GONE = "That provider isn't available.";

export const PROVIDER_DISCONNECT: AnyVoiceCommand = commandFromStoreWrite<ProviderArg>({
  command: {
    id: 'provider.disconnect',
    area: 'navigation',
    page: 'anywhere',
    args: { provider: { kind: 'choice', choices: PROVIDER_CHOICES } },
    effect: 'delete',
    risk: 'confirm',
    undo: 'none',
    verb: 'Disconnect',
    phrases: {
      it: ['disconnetti il provider', 'esci dal provider'],
      en: ['disconnect the provider', 'sign out of the provider'],
      es: ['desconecta el proveedor'],
      fr: ['déconnecte le fournisseur'],
      de: ['trenne den anbieter'],
    },
    pre: ({ args, state }) => {
      const id = providerIdOf({ choice: args.provider });
      const facts = id === null ? null : providerFactsOf({ state, id });
      if (facts === null) {
        return { reason: GONE };
      }
      return facts.canDisconnect ? null : { reason: `${facts.label} isn't connected.` };
    },
    describe: ({ args, state }) => {
      const id = providerIdOf({ choice: args.provider });
      const facts = id === null ? null : providerFactsOf({ state, id });
      return `Disconnect ${facts === null ? 'the provider' : facts.label} (signs the CLI out on this machine)`;
    },
    run: async ({ args, env }) => {
      const id = providerIdOf({ choice: args.provider });
      if (id === null) {
        return { isOk: false, reason: GONE };
      }
      await env.getState().logoutProvider(id);
      return { isOk: true, touched: [{ kind: 'setting', id }] };
    },
  },
});
