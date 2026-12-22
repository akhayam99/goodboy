import { ANOTHER_ACTION_RUNNING } from '../../actions/anotherActionRunning';
import { bindTarget } from '../../actions/registry';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { openRecordVerbOf } from './openRecordVerbOf';
import { withSeenGuard } from './withSeenGuard';

type VerbArg = {
  readonly verb: string;
};

const NO_VERB = 'Open one issue and name an action from its menu.';

const BASE: AnyVoiceCommand = commandFromStoreWrite<VerbArg>({
  command: {
    id: 'record.adapted',
    area: 'tasks',
    page: 'anywhere',
    args: { verb: { kind: 'text' } },
    verb: 'Run',
    effect: 'host',
    risk: 'confirm',
    undo: 'none',
    phrases: {
      it: ['chiudi questa issue', 'assegnala a me'],
      en: ['close this issue', 'assign it to me'],
      es: ['cierra esta issue'],
      fr: ['ferme cette issue'],
      de: ['schließe dieses Issue'],
    },
    pre: ({ args }) => {
      const found = openRecordVerbOf({ spoken: args.verb });
      if (found === null) {
        return { reason: NO_VERB };
      }
      return found.verb.blockedReason === null ? null : { reason: found.verb.blockedReason };
    },
    describe: ({ args }) => {
      const found = openRecordVerbOf({ spoken: args.verb });
      return found === null
        ? 'Run an action on the open issue'
        : `${found.verb.label} on ${found.target.facts.identifier} in ${found.target.facts.providerLabel}`;
    },
    run: async ({ args, env }) => {
      const found = openRecordVerbOf({ spoken: args.verb });
      const bound =
        found === null ? null : bindTarget({ state: env.getState(), target: found.target });
      if (found === null || bound === null) {
        return { isOk: false, reason: NO_VERB };
      }
      let outcome: Awaited<ReturnType<typeof bound.run>>;
      try {
        outcome = await bound.run({ actionId: found.actionId, env });
      } catch (error) {
        if (error instanceof Error && error.message === ANOTHER_ACTION_RUNNING) {
          return { isOk: false, reason: ANOTHER_ACTION_RUNNING };
        }
        throw error;
      }
      return outcome === 'done'
        ? { isOk: true, touched: [] }
        : { isOk: false, reason: `${found.verb.label} did not run.` };
    },
  },
});

export const RECORD_ADAPTED: AnyVoiceCommand = withSeenGuard({
  command: BASE,
  seenOf: ({ args }) => {
    const verb = args['verb'];
    const found = typeof verb === 'string' ? openRecordVerbOf({ spoken: verb }) : null;
    return found === null ? null : `${found.target.facts.identifier}:${found.actionId}`;
  },
  changed: 'That issue changed since you asked. Ask again.',
});
