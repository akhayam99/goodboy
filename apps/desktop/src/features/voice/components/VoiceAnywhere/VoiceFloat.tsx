import type { ReactNode } from 'react';
import { AnchoredLayer, cn, FLOATING_SURFACE, POPOVER_WIDTH_CLASS } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { floatAnnouncementOf } from '../../floatAnnouncementOf';
import { useCardFocusReturn } from '../../hooks/useCardFocusReturn';
import { useFloatView } from '../../hooks/useFloatView';
import { useVoicePorts } from '../../hooks/useVoicePorts';
import { FloatAnswer } from './FloatAnswer';
import { FloatLine } from './FloatLine';
import { FloatPlan } from './FloatPlan';
import { ListenPill } from './ListenPill';
import { UnloadedPill } from './UnloadedPill';

type Props = {
  readonly children: ReactNode;
};

export const VoiceFloat = ({ children }: Props) => {
  const view = useFloatView();
  const floatId = useAppStore((state) => state.voiceFloatId);
  const ports = useVoicePorts();
  const focus = useCardFocusReturn();
  const isCardShown =
    floatId !== null && (view.kind === 'plan' || view.kind === 'line' || view.kind === 'answer');
  return (
    <div data-voice-anywhere="" className="flex min-w-0">
      {view.kind === 'listening' || view.kind === 'working' ? (
        <ListenPill
          said={view.said}
          pendingWords={view.kind === 'listening' ? view.pendingWords : 0}
          isWorking={view.kind === 'working'}
        />
      ) : null}
      {view.kind === 'dictating' ? (
        <ListenPill
          said={view.said}
          pendingWords={view.pendingWords}
          isWorking={false}
          dictationName={view.name}
        />
      ) : null}
      {view.kind === 'unloaded' ? <UnloadedPill heardId={view.heardId} said={view.said} /> : null}
      {view.kind === 'listening' ||
      view.kind === 'working' ||
      view.kind === 'unloaded' ||
      view.kind === 'dictating'
        ? null
        : children}
      <p role="status" aria-live="polite" data-voice-announce="" className="sr-only">
        {floatAnnouncementOf({ view })}
      </p>
      {isCardShown ? (
        <AnchoredLayer
          side="bottom"
          alignment="center"
          className={cn(FLOATING_SURFACE, view.kind !== 'line' && POPOVER_WIDTH_CLASS.studio)}
        >
          <section
            aria-label={NAMES.voice}
            onFocusCapture={focus.onFocusCapture}
            onBlurCapture={focus.onBlurCapture}
          >
            {view.kind === 'plan' ? <FloatPlan plan={view.plan} ports={ports} /> : null}
            {view.kind === 'answer' && floatId !== null ? (
              <FloatAnswer
                key={floatId}
                floatId={floatId}
                plan={view.plan}
                answer={view.answer}
                stepIndex={view.stepIndex}
                ports={ports}
              />
            ) : null}
            {view.kind === 'line' && floatId !== null ? (
              <FloatLine
                key={floatId}
                floatId={floatId}
                tone={view.tone}
                text={view.text}
                action={view.action}
                miss={view.miss ?? null}
                ports={ports}
              />
            ) : null}
          </section>
        </AnchoredLayer>
      ) : null}
    </div>
  );
};
