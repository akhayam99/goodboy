import { Microphone } from '@goodboy/ui/icons';
import { ICON_SIZE, Tooltip, useEscapeLayer } from '@goodboy/ui';
import type { Plan } from '../../../commands/plan';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { useFloatKeys } from '../../hooks/useFloatKeys';
import { languageNameOf } from '../../languageNameOf';
import { PlanView } from '../VoicePage/PlanView';

type Props = {
  readonly plan: Plan;
  readonly ports: VoicePorts;
};

export const FloatPlan = ({ plan, ports }: Props) => {
  useFloatKeys({ plan });
  useEscapeLayer(
    () => void useAppStore.getState().cancelPlan({ planId: plan.id }),
    plan.status === 'needs',
  );
  const tag = plan.source === 'typed' ? 'Typed' : (plan.language ?? '').toUpperCase();
  const tagTitle =
    plan.source === 'typed' ? 'Typed' : (languageNameOf({ code: plan.language }) ?? tag);
  return (
    <div data-voice-card="plan" className="flex min-w-0 flex-col gap-tight p-default">
      <div className="flex min-w-0 items-center gap-tight">
        <Microphone size={ICON_SIZE.row} aria-hidden className="shrink-0 text-faint-foreground" />
        <span className="min-w-0 flex-1 truncate text-ui text-muted-foreground">
          “{plan.utterance}”
        </span>
        {tag === '' ? null : (
          <Tooltip content={tagTitle} side="bottom">
            <span className="shrink-0 text-meta text-faint-foreground">{tag}</span>
          </Tooltip>
        )}
      </div>
      <PlanView plan={plan} ports={ports} isUndone={false} />
    </div>
  );
};
