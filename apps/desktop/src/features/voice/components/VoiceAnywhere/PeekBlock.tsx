import type { Plan } from '../../../commands/plan';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAssistantKeys } from '../../hooks/useAssistantKeys';
import { PinnedBlock } from '../AssistantPane/PinnedBlock';
import { PlanProgress } from './PlanProgress';

type Props = {
  readonly plan: Plan | null;
  readonly turnId: string | null;
  readonly ports: VoicePorts;
};

export const PeekBlock = ({ plan, turnId, ports }: Props) => {
  useAssistantKeys({ plan, openChoiceTurnId: turnId, ports });
  return (
    <div data-voice-card="peek-block" className="flex min-w-0 flex-col pb-default">
      <PinnedBlock ports={ports} />
      {plan !== null && plan.status === 'running' ? <PlanProgress plan={plan} /> : null}
    </div>
  );
};
