import type { HandlerParams, HandlerResult } from './handlerTypes';
import type { DecideActionOf } from './decideAction';
import { refusedResult } from './handlerResults';

export const continueRun = async ({
  action,
}: HandlerParams<DecideActionOf<'continueRun'>>): Promise<HandlerResult> =>
  refusedResult({ code: 'unknown-target', message: `The run ${action.runId} isn't on your Mac.` });
