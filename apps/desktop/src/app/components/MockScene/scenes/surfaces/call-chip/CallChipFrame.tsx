import { useEffect, useRef, useState } from 'react';
import { CallChip } from '../../../../../../features/calendar/chip/CallChip';
import type { ChipView } from '../../../../../../features/calendar/chip/callChipTypes';
import { chipFaceOf } from '../../../../../../features/calendar/chip/chipFaceOf';
import { applyDocumentTheme } from '../../../../../../shared/lib/theme';

type Props = {
  readonly view: ChipView;
  readonly now: number;
  readonly theme: 'light' | 'dark';
  readonly pressed: string | null;
};

const ignore = (): void => undefined;

export const CallChipFrame = ({ view, now, theme, pressed }: Props) => {
  const [isReady, setIsReady] = useState(false);
  const chip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    applyDocumentTheme({ theme });
    setIsReady(true);
  }, [theme]);

  useEffect(() => {
    if (!isReady || pressed === null) {
      return;
    }
    chip.current?.querySelector<HTMLButtonElement>(`button[aria-label="${pressed}"]`)?.click();
  }, [isReady, pressed]);

  if (!isReady) {
    return null;
  }
  return (
    <main className="relative h-screen overflow-hidden bg-muted">
      <div className="absolute inset-x-16 top-16 bottom-32 rounded-lg border border-border bg-background" />
      <div ref={chip} className="absolute right-4 bottom-4 flex w-max">
        <CallChip
          face={chipFaceOf({ view, now })}
          now={now}
          canClose
          onAct={ignore}
          onClose={ignore}
        />
      </div>
    </main>
  );
};
