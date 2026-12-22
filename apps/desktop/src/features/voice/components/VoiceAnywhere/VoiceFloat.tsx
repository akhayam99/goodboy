import type { ReactNode } from 'react';
import { AnchoredLayer, cn, FLOATING_SURFACE, POPOVER_WIDTH_CLASS } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import { floatAnnouncementOf } from '../../floatAnnouncementOf';
import { useCardFocusReturn } from '../../hooks/useCardFocusReturn';
import { useFloatView } from '../../hooks/useFloatView';
import { useIsPaneOpen } from '../../hooks/useIsPaneOpen';
import { useVoicePorts } from '../../hooks/useVoicePorts';
import { AssistantPeek } from './AssistantPeek';
import { ListenPill } from './ListenPill';
import { UnloadedPill } from './UnloadedPill';

type Props = {
  readonly children: ReactNode;
};

export const VoiceFloat = ({ children }: Props) => {
  const view = useFloatView();
  const peekId = useAppStore((state) => state.voicePeekId);
  const isPaneOpen = useIsPaneOpen();
  const ports = useVoicePorts();
  const focus = useCardFocusReturn();
  const isPeekShown =
    peekId !== null &&
    !isPaneOpen &&
    (view.kind === 'plan' ||
      view.kind === 'choice' ||
      view.kind === 'line' ||
      view.kind === 'answer');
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
      {isPeekShown ? (
        <AnchoredLayer
          side="bottom"
          alignment="center"
          className={cn(FLOATING_SURFACE, POPOVER_WIDTH_CLASS.studio)}
        >
          <section
            aria-label={ASSISTANT_NAME}
            onFocusCapture={focus.onFocusCapture}
            onBlurCapture={focus.onBlurCapture}
          >
            <AssistantPeek peekId={peekId} view={view} ports={ports} />
          </section>
        </AnchoredLayer>
      ) : null}
    </div>
  );
};
