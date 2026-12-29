import { childAskCallOf, childAskVerdictOf } from '@goodboy/core/auto';
import { hopelessAskFactOf } from '@goodboy/core/auto/hopeless-ask';
import { brandId, type IsoDateTime } from '@goodboy/types';
import { askBatchOf } from '../../../../features/permissions/askBatchOf';
import { isWindows } from '../../../../shared/platform/isWindows';
import type { AppStore } from '../../../store';
import type { DeniedAsk, RetireAsksParams } from '../ports';

type Params = {
  readonly state: Pick<AppStore, 'transcripts' | 'sessionMounts' | 'appendTurnEvent'>;
  readonly nowMs: number;
  readonly params: RetireAsksParams;
};

export const retireOpenAsks = ({ state, nowMs, params }: Params): ReadonlyArray<DeniedAsk> => {
  const { sessionId, agentId, job = null, isHopelessOnly = false } = params;
  const mountRoots = (state.sessionMounts[sessionId] ?? []).flatMap((view) =>
    view.worktreePath === null ? [] : [view.worktreePath],
  );
  return askBatchOf({ events: state.transcripts[agentId] ?? [] }).open.flatMap(
    (ask): ReadonlyArray<DeniedAsk> => {
      const target = {
        job,
        toolName: ask.toolName,
        input: ask.input,
        mountRoots,
        isWindows: isWindows(),
      };
      const hopeless = hopelessAskFactOf(target);
      if (isHopelessOnly && hopeless === null) {
        return [];
      }
      const verdict = childAskVerdictOf(target);
      const fact = hopeless ?? (verdict.kind === 'card' ? null : verdict.fact);
      const call = childAskCallOf({ toolName: ask.toolName, input: ask.input });
      state.appendTurnEvent(agentId, sessionId, {
        kind: 'permission_decision',
        runId: ask.runId,
        toolUseId: ask.toolUseId,
        decision: 'deny',
        scope: 'once',
        ruleId: null,
        decidedBy: 'engine',
        reason: fact ?? `Not run, nobody answered: ${call}`,
        ...(fact === null && { isUnanswered: true }),
        at: brandId<IsoDateTime>({ value: new Date(nowMs).toISOString() }),
      });
      return [
        {
          runId: ask.runId,
          toolUseId: ask.toolUseId,
          call,
          ...(fact !== null && { fact }),
        },
      ];
    },
  );
};
