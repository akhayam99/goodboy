import type { AnyVoiceCommand } from '../commands/voiceCommand';
import type { PlanStep, StepStatus } from '../commands/plan';
import type { VoiceHistoryStepEntry } from '../../store/slices/voice/state';
import { commandLabelOf } from './commandLabelOf';
import { CONFIRM_EXPIRED } from './confirmExpired';

type Params = {
  readonly live: PlanStep | undefined;
  readonly stored: VoiceHistoryStepEntry | undefined;
  readonly command: AnyVoiceCommand | undefined;
  readonly target: string | null;
};

export type ActionView = {
  readonly index: number;
  readonly status: StepStatus;
  readonly text: string;
  readonly meta: string | null;
  readonly reason: string | null;
  readonly canUndo: boolean;
  readonly isLive: boolean;
};

type MetaParams = {
  readonly status: StepStatus;
  readonly reason: string | null;
  readonly restoredText: string | undefined;
  readonly target: string | null;
};

const actionMetaOf = ({ status, reason, restoredText, target }: MetaParams): string | null => {
  if (
    (status === 'failed' || status === 'skipped' || reason === CONFIRM_EXPIRED) &&
    reason !== null
  ) {
    return reason;
  }
  if (status === 'undone' && restoredText !== undefined) {
    return restoredText;
  }
  return target;
};

export const actionViewOf = ({ live, stored, command, target }: Params): ActionView | null => {
  if (live !== undefined) {
    const said =
      live.describe ?? (command === undefined ? live.commandId : commandLabelOf({ command }));
    const text = (live.fromEarlier?.length ?? 0) > 0 ? `${said} (from earlier)` : said;
    return {
      index: live.index,
      status: live.status,
      text,
      meta: actionMetaOf({
        status: live.status,
        reason: live.reason,
        restoredText: live.restoredText,
        target,
      }),
      reason: live.reason,
      canUndo: live.status === 'done' && (live.undoId !== null || live.inverse !== null),
      isLive: true,
    };
  }
  if (stored === undefined) {
    return null;
  }
  return {
    index: stored.index,
    status: stored.status,
    text: stored.text,
    meta: actionMetaOf({
      status: stored.status,
      reason: stored.reason,
      restoredText: stored.restoredText,
      target,
    }),
    reason: stored.reason,
    canUndo: stored.status === 'done' && (stored.undoId !== null || stored.inverse !== null),
    isLive: false,
  };
};
