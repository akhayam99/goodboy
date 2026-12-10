import { useEffect, useState } from 'react';
import { POPOVER_WIDTH_CLASS } from '@goodboy/ui';
import { CallChip } from '../../../../../../features/calendar/chip/CallChip';
import type { ChipView } from '../../../../../../features/calendar/chip/callChipTypes';
import { applyDocumentTheme } from '../../../../../../shared/lib/theme';
import { sceneClock } from '../../../sceneClock';

const CLOCK = sceneClock({ anchor: '2026-11-27T10:29:18.000Z' });
const NOW = CLOCK.ms({ at: '2026-11-27T10:29:18.000Z' });
const START = CLOCK.ms({ at: '2026-11-27T10:30:00.000Z' });

const VIEW: ChipView = {
  kind: 'soon',
  title: 'Harborline sync',
  start: START,
  host: '',
  rows: [],
};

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
      <div className="absolute right-4 bottom-4">
        <div className={POPOVER_WIDTH_CLASS.wide}>
          <CallChip view={VIEW} now={NOW} hasFailed={false} onAct={ignore} />
        </div>
      </div>
    </main>
  );
};
