import { useEffect, useState } from 'react';
import { CallChip } from '../../../../../../features/calendar/chip/CallChip';
import type { ChipView } from '../../../../../../features/calendar/chip/callChipTypes';
import { chipFaceOf } from '../../../../../../features/calendar/chip/chipFaceOf';
import { applyDocumentTheme } from '../../../../../../shared/lib/theme';
import { sceneClock } from '../../../sceneClock';

const CLOCK = sceneClock({ anchor: '2026-11-27T10:29:18.000Z' });
const NOW = CLOCK.ms({ at: '2026-11-27T10:29:18.000Z' });
const START = CLOCK.ms({ at: '2026-11-27T10:30:00.000Z' });

const VIEW: ChipView = {
  kind: 'soon',
  title: 'Harborline sync',
  start: START,
  canJoin: false,
  recording: null,
};

const FACE = chipFaceOf({ view: VIEW, now: NOW });

type Props = {
  readonly theme: 'light' | 'dark';
};

const ignore = (): void => undefined;

export const ToastCornerScene = ({ theme }: Props) => {
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    applyDocumentTheme({ theme });
    setIsReady(true);
  }, [theme]);
  if (!isReady) {
    return null;
  }
  return (
    <main className="relative h-screen overflow-hidden bg-muted">
      <div className="absolute right-4 bottom-4 flex w-max">
        <CallChip face={FACE} now={NOW} canClose onAct={ignore} onClose={ignore} />
      </div>
    </main>
  );
};
