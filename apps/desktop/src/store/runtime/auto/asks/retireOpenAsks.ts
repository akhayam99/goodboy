import { childAskCallOf, childAskVerdictOf } from '@goodboy/core/auto';
import { hopelessAskFactOf } from '@goodboy/core/auto/hopeless-ask';
import { brandId, type IsoDateTime } from '@goodboy/types';
import { askBatchOf } from '../../../../features/permissions/askBatchOf';
import { isWindows } from '../../../../shared/platform/isWindows';
import type { AppStore } from '../../../store';
import type { DeniedAsk, RetireAsksParams } from '../ports';
import { askRootsOf } from './askRootsOf';

type Params = {
  readonly state: Pick<
    AppStore,
    | 'transcripts'
    | 'sessions'
    | 'projects'
    | 'sessionProjectMounts'
    | 'sessionMounts'
    | 'appendTurnEvent'
  >;
  readonly nowMs: number;
  readonly params: RetireAsksParams;
};

export const retireOpenAsks = ({ state, nowMs, params }: Params): ReadonlyArray<DeniedAsk> => {
  const { sessionId, agentId, job = null, isHopelessOnly = false } = params;
  const mountRoots = askRootsOf({ state, sessionId });
  return askBatchOf({ events: state.transcripts[agentId] ?? [] }).open.flatMap(
    (ask): ReadonlyArray<DeniedAsk> => {
      const call = { toolName: ask.toolName, input: ask.input, isWindows: isWindows() };
      const target = { ...call, job, mountRoots };
      const hopeless = hopelessAskFactOf(target);
      if (isHopelessOnly && hopeless === null) {
        return [];
      }
      const verdict = childAskVerdictOf(target);
      const fact = hopeless ?? (verdict.kind === 'card' ? null : verdict.fact);
      const callText = childAskCallOf(call);
      state.appendTurnEvent(agentId, sessionId, {
        kind: 'permission_decision',
        runId: ask.runId,
        toolUseId: ask.toolUseId,
        decision: 'deny',
        scope: 'once',
        ruleId: null,
        decidedBy: 'engine',
        reason: fact ?? `Not run, nobody answered: ${callText}`,
        ...(fact === null && { isUnanswered: true }),
        at: brandId<IsoDateTime>({ value: new Date(nowMs).toISOString() }),
      });
      return [
        {
          runId: ask.runId,
          toolUseId: ask.toolUseId,
          call: callText,
          ...(fact !== null && { fact }),
        },
      ];
    },
  );
};
