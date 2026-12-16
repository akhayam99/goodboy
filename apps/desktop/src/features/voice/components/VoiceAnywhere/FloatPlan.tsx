import { Keyboard, Microphone } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';
import type { Plan } from '../../../commands/plan';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { useCardEscape } from '../../hooks/useCardEscape';
import { useFloatKeys } from '../../hooks/useFloatKeys';
import { PlanView } from '../VoicePage/PlanView';
import { TalkingAbout } from '../TalkingAbout';
import { VoiceTag } from '../VoiceTag';

type Props = {
  readonly plan: Plan;
  readonly ports: VoicePorts;
};

export const FloatPlan = ({ plan, ports }: Props) => {
  useFloatKeys({ plan });
  useCardEscape({
    onEscape: () => void useAppStore.getState().cancelPlan({ planId: plan.id }),
    isActive: plan.status === 'needs',
    isBase: false,
  });
  const Glyph = plan.source === 'typed' ? Keyboard : Microphone;
  return (
    <div data-voice-card="plan" className="flex min-w-0 flex-col gap-tight p-default">
      <div className="flex min-w-0 items-center gap-tight">
        <Glyph size={ICON_SIZE.row} aria-hidden className="shrink-0 text-faint-foreground" />
        <span className="min-w-0 flex-1 truncate text-ui text-muted-foreground">
          “{plan.utterance}”
        </span>
        <VoiceTag source={plan.source} language={plan.language} />
      </div>
      <TalkingAbout />
      <PlanView plan={plan} ports={ports} isUndone={false} isCompact />
    </div>
  );
};
