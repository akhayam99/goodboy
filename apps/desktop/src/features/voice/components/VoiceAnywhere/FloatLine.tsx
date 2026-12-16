import { useEffect } from 'react';
import { Button, useEscapeLayer } from '@goodboy/ui';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { openDestination } from '../../../../shared/navigation/openDestination';
import { NAMES } from '../../../../shared/utils/names';
import { FLOAT_DISMISS_MS } from '../../floatDismissMs';
import type { FloatLineAction, FloatLineTone } from '../../floatViewOf';
import { StepGlyph } from '../VoicePage/StepGlyph';
import { LineAction } from './LineAction';

const OPEN_IN_VOICE = `Open in ${NAMES.voice}`;

const GLYPH_STATUS = { done: 'done', failed: 'failed', undone: 'undone' } as const;

type Props = {
  readonly floatId: string;
  readonly tone: FloatLineTone;
  readonly text: string;
  readonly action: FloatLineAction;
  readonly ports: VoicePorts;
};

export const FloatLine = ({ floatId, tone, text, action, ports }: Props) => {
  const sink = () => useAppStore.getState().voiceSinkFloat({ floatId });
  useEscapeLayer(sink, true);

  useEffect(() => {
    if (tone === 'failed') {
      return;
    }
    const timer = window.setTimeout(
      () => useAppStore.getState().voiceSinkFloat({ floatId }),
      FLOAT_DISMISS_MS,
    );
    return () => window.clearTimeout(timer);
  }, [floatId, tone, text]);

  return (
    <div
      role={tone === 'failed' ? 'alert' : 'status'}
      data-voice-card="line"
      data-voice-tone={tone}
      className="flex h-10 min-w-0 items-center gap-tight pl-3 pr-2"
    >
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
  );
};
