import { useRef } from 'react';
import { Button } from '@goodboy/ui';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { openDestination } from '../../../../shared/navigation/openDestination';
import { NAMES } from '../../../../shared/utils/names';
import { FLOAT_DISMISS_MS } from '../../floatDismissMs';
import type { FloatLineAction, FloatLineTone, FloatMiss } from '../../floatViewOf';
import { useAutoClose } from '../../hooks/useAutoClose';
import { useCardEscape } from '../../hooks/useCardEscape';
import { MissChoices } from '../VoicePage/MissChoices';
import { StepGlyph } from '../VoicePage/StepGlyph';
import { LineAction } from './LineAction';

const OPEN_IN_VOICE = `Open in ${NAMES.voice}`;

const GLYPH_STATUS = { done: 'done', failed: 'failed', undone: 'undone' } as const;

type Props = {
  readonly floatId: string;
  readonly tone: FloatLineTone;
  readonly text: string;
  readonly action: FloatLineAction;
  readonly miss: FloatMiss | null;
  readonly ports: VoicePorts;
};

export const FloatLine = ({ floatId, tone, text, action, miss, ports }: Props) => {
  const lineRef = useRef<HTMLDivElement>(null);
  const isHoveredRef = useRef(false);
  const sink = () => useAppStore.getState().voiceSinkFloat({ floatId });
  useCardEscape({ onEscape: sink, isActive: true, isBase: true });
  useAutoClose({
    delayMs: FLOAT_DISMISS_MS[tone],
    isHeld: () =>
      isHoveredRef.current || lineRef.current?.contains(document.activeElement) === true,
    onClose: sink,
    resetKey: `${floatId}:${tone}:${text}`,
  });

  return (
    <div
      ref={lineRef}
      data-voice-card="line"
      data-voice-tone={tone}
      onPointerEnter={() => {
        isHoveredRef.current = true;
      }}
      onPointerLeave={() => {
        isHoveredRef.current = false;
      }}
      className="flex min-w-0 flex-col pb-2"
    >
      <div className="flex h-10 min-w-0 items-center gap-tight pl-3 pr-2">
        <StepGlyph status={GLYPH_STATUS[tone]} />
        <span className="min-w-0 flex-1 truncate text-ui text-foreground">{text}</span>
        <LineAction action={action} ports={ports} />
        <Button
          variant="quiet"
          size="sm"
          onClick={() => {
            sink();
            openDestination({ id: 'voice' });
          }}
        >
          {OPEN_IN_VOICE}
        </Button>
      </div>
      {miss === null ? null : (
        <div className="min-w-0 px-2">
          <MissChoices
            heardId={miss.heardId}
            said={miss.said}
            nearest={miss.nearest}
            ports={ports}
          />
        </div>
      )}
    </div>
  );
};
