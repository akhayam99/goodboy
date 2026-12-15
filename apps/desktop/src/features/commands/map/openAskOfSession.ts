import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { SessionAsk } from './sessionAsk';
import { sessionAsksOf } from './sessionAsksOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly toolUseId: string;
};

export const openAskOfSession = ({ state, sessionId, toolUseId }: Params): SessionAsk | null =>
  sessionAsksOf({ state, sessionId }).find((found) => found.ask.toolUseId === toolUseId) ?? null;
