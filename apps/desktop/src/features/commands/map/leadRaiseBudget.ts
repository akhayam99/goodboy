import type { SessionId } from '@goodboy/types';
import { applyLimit } from '../../companion/actions/applyLimit';
import { decidePorts } from '../../companion/actions/decidePorts';
import { limitScopeOfStore, limitTargetOf } from '../../companion/actions/limitTargets';
import type { AppStore } from '../../../store/store';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { outcomeOfHandler } from './decideShim';
import { leadAgentOf } from './leadAgentOf';

type BudgetArgs = {
  readonly session: SessionId;
  readonly amount: number;
};

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

const NO_LIMIT = 'This session has no limit to raise.';

const budgetTargetOf = ({ state, sessionId }: Params) => {
  const treeId = state.autoTreeViews?.[sessionId]?.[0]?.tree.id;
  return treeId === undefined
    ? null
    : limitTargetOf({ scope: limitScopeOfStore({ store: state }), sessionId, runId: treeId });
};

export const LEAD_RAISE_BUDGET: AnyVoiceCommand = commandFromStoreWrite<BudgetArgs>({
  command: {
    id: 'lead.raiseBudget',
    area: 'lead',
    page: 'anywhere',
    args: { session: { kind: 'session' }, amount: { kind: 'money' } },
    effect: 'spend',
    risk: 'confirm',
    undo: 'none',
    verb: 'Raise',
    phrases: {
      it: ['alza il budget a cinque dollari', 'alza il limite'],
      en: ['raise the budget to five dollars', 'raise the limit'],
    },
    pre: ({ args, state }) => {
      const target = budgetTargetOf({ state, sessionId: args.session });
      if (target === null) {
        return { reason: NO_LIMIT };
      }
      return args.amount > target.limit
        ? null
        : { reason: `The new limit must be more than $${target.limit.toFixed(2)}.` };
    },
    describe: ({ args }) => `Raise the Lead limit to $${args.amount.toFixed(2)}`,
    run: async ({ args, env }) => {
      const state = env.getState();
      const target = budgetTargetOf({ state, sessionId: args.session });
      const treeId = state.autoTreeViews?.[args.session]?.[0]?.tree.id;
      if (
        target === null ||
        treeId === undefined ||
        leadAgentOf({ state, sessionId: args.session }) === null
      ) {
        return { isOk: false, reason: NO_LIMIT };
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
  },
});
