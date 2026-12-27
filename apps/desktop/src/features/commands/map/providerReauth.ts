import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { ProviderArg } from './providerArg';
import { PROVIDER_CHOICES, providerIdOf } from './providerChoices';
import { providerFactsOf } from './providerFactsOf';

const GONE = "That provider isn't available.";

export const PROVIDER_REAUTH: AnyVoiceCommand = commandFromStoreWrite<ProviderArg>({
  command: {
    id: 'provider.reauth',
    area: 'navigation',
    page: 'anywhere',
    args: { provider: { kind: 'choice', choices: PROVIDER_CHOICES } },
    effect: 'write',
    risk: 'confirm',
    undo: 'none',
    verb: 'Sign in',
    phrases: {
      it: ['accedi di nuovo al provider', 'rifai il login del provider'],
      en: ['sign in to the provider again', 'reauthenticate the provider'],
      es: ['inicia sesión de nuevo en el proveedor'],
      fr: ['reconnecte-moi au fournisseur'],
      de: ['melde mich beim anbieter neu an'],
    },
    pre: ({ args, state }) => {
      const id = providerIdOf({ choice: args.provider });
      const facts = id === null ? null : providerFactsOf({ state, id });
      if (facts === null) {
        return { reason: GONE };
      }
      return facts.canReauth ? null : { reason: `${facts.label} can't sign in again from here.` };
    },
    describe: ({ args, state }) => {
      const id = providerIdOf({ choice: args.provider });
      const facts = id === null ? null : providerFactsOf({ state, id });
      const label = facts === null ? 'the provider' : facts.label;
      return facts?.willSignOutOnReauth === true
        ? `Sign in to ${label} again (signs you out of ${label} first)`
        : `Sign in to ${label} again`;
    },
    run: async ({ args, env }) => {
      const id = providerIdOf({ choice: args.provider });
      if (id === null) {
        return { isOk: false, reason: GONE };
      }
      await env.getState().connectProvider({ providerId: id, step: 'login' });
      return { isOk: true, touched: [{ kind: 'setting', id }] };
    },
  },
});
