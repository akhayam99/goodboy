import type { SessionId } from '@goodboy/types';
import { sumSessionCost } from '../../../store/slices/sessions/sumSessionCost';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export type SessionSpend = {
  readonly spent: number;
  readonly limit: number | null;
};

export const spendOf = ({ state, sessionId }: Params): SessionSpend => ({
  spent: sumSessionCost(state.sessionTelemetry[sessionId] ?? []),
  limit: state.sessionBudgets[sessionId]?.softCapUsd ?? null,
});
