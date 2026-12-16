import type { ReactNode } from 'react';
import { AnchoredLayer, cn, FLOATING_SURFACE, POPOVER_WIDTH_CLASS } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { useFloatView } from '../../hooks/useFloatView';
import { useVoicePorts } from '../../hooks/useVoicePorts';
import { FloatLine } from './FloatLine';
import { FloatPlan } from './FloatPlan';
import { ListenPill } from './ListenPill';

type Props = {
  readonly children: ReactNode;
};

export const VoiceAnywhere = ({ children }: Props) => {
  const view = useFloatView();
  const floatId = useAppStore((state) => state.voiceFloatId);
  const ports = useVoicePorts();
  const isCardShown = floatId !== null && (view.kind === 'plan' || view.kind === 'line');
  return (
    <div data-voice-anywhere="" className="flex min-w-0">
      {view.kind === 'listening' ? (
        <ListenPill said={view.said} partial={view.partial} isWorking={false} />
      ) : null}
      {view.kind === 'working' ? <ListenPill said={view.said} partial="" isWorking /> : null}
      {view.kind === 'listening' || view.kind === 'working' ? null : children}
      {isCardShown ? (
        <AnchoredLayer
          side="bottom"
          className={cn(FLOATING_SURFACE, view.kind === 'plan' && POPOVER_WIDTH_CLASS.studio)}
        >
          <section role="dialog" aria-modal="false" aria-label={NAMES.voice}>
            {view.kind === 'plan' ? <FloatPlan plan={view.plan} ports={ports} /> : null}
            {view.kind === 'line' && floatId !== null ? (
              <FloatLine
                key={floatId}
                floatId={floatId}
                tone={view.tone}
                text={view.text}
                action={view.action}
                ports={ports}
              />
            ) : null}
          </section>
        </AnchoredLayer>
      ) : null}
    </div>
  );
};
