import type { VoiceToolCall } from '@goodboy/core/voice';
import type { PlanInputStep } from '../../../../features/commands/plan';

type Params = {
  readonly call: VoiceToolCall;
};

export const planInputOf = ({ call }: Params): PlanInputStep => ({
  commandId: call.tool,
  args: call.args,
  ...(call.onlyIf === undefined
    ? {}
    : { onlyIf: { index: call.onlyIf.step - 1, outcome: call.onlyIf.outcome } }),
});
