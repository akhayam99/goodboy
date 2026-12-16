import { applyLimit } from '../../companion/actions/applyLimit';
import { decidePorts } from '../../companion/actions/decidePorts';
import { limitScopeOfStore, limitTargetOf } from '../../companion/actions/limitTargets';
import { serializedBy } from '../../companion/actions/sessionLock';
import type { AppStore } from '../../../store/store';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { outcomeOfHandler } from './decideShim';
import type { LeadArgs } from './leadArgs';
import { leadOfOtherSession } from './leadOfOtherSession';
import { SEEN_CHANGED } from './seenChanged';
import { seenNumberOf } from './seenNumberOf';
import { sessionLabelOf } from './sessionLabelOf';

type BudgetArgs = LeadArgs & {
  readonly amount: number;
};

type Params = {
  readonly state: AppStore;
  readonly args: BudgetArgs;
};

const NO_LIMIT = 'This Lead has no limit to raise.';

const treeIdOf = ({ state, args }: Params): string | null =>
  (state.autoTreeViews?.[args.session] ?? []).find((view) => view.tree.rootAgentId === args.lead)
    ?.tree.id ?? null;

const budgetTargetOf = ({ state, args }: Params) => {
  const treeId = treeIdOf({ state, args });
  return treeId === null
    ? null
    : limitTargetOf({
        scope: limitScopeOfStore({ store: state }),
        sessionId: args.session,
        runId: treeId,
      });
};

export const LEAD_RAISE_BUDGET: AnyVoiceCommand = commandFromStoreWrite<BudgetArgs>({
  command: {
    id: 'lead.raiseBudget',
    area: 'lead',
    page: 'anywhere',
    args: { session: { kind: 'session' }, lead: { kind: 'lead' }, amount: { kind: 'money' } },
    effect: 'spend',
    risk: 'confirm',
    undo: 'none',
    verb: 'Raise',
    phrases: {
      it: [
        'alza il budget a cinque dollari',
        'alza il limite del Lead a dieci dollari',
        'porta il budget a venti dollari',
      ],
      en: ['raise the budget to five dollars', 'raise the lead limit to ten dollars'],
    },
    pre: ({ args, state }) => {
      const other = leadOfOtherSession({ args, state });
      if (other !== null) {
        return other;
      }
      const target = budgetTargetOf({ state, args });
      if (target === null) {
        return { reason: NO_LIMIT };
      }
      return args.amount > target.limit
        ? null
        : { reason: `The new limit must be more than $${target.limit.toFixed(2)}.` };
    },
    seen: ({ args, state }): ResolvedArgs => {
      const target = budgetTargetOf({ state, args });
      return target === null ? {} : { limit: target.limit };
    },
    describe: ({ args, state }) =>
      `Raise the Lead limit of ${sessionLabelOf({ state, sessionId: args.session })} to $${args.amount.toFixed(2)}`,
    run: async ({ args, env, seen }) => {
      const seenLimit = seenNumberOf({ seen, name: 'limit' });
      if (seenLimit === null) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      return serializedBy({
        key: args.session,
        work: async () => {
          const state = env.getState();
          const treeId = treeIdOf({ state, args });
          const target = budgetTargetOf({ state, args });
          if (target === null || treeId === null) {
            return { isOk: false, reason: NO_LIMIT };
          }
          if (target.limit !== seenLimit) {
            return { isOk: false, reason: SEEN_CHANGED };
          }
          const result = await applyLimit({
            store: state,
            ports: decidePorts,
            sessionId: args.session,
            runId: treeId,
            target,
            nextLimit: args.amount,
            failure: "Couldn't raise the limit.",
          });
          return outcomeOfHandler({ result, touched: [{ kind: 'session', id: args.session }] });
        },
      });
    },
  },
});
