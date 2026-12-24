import type { ReactNode } from 'react';
import type { CardView } from '../../cardViewOf';
import { floatAnnouncementOf } from '../../floatAnnouncementOf';
import type { PillView } from '../../pillViewOf';
import { ListenPill } from './ListenPill';
import { UnloadedPill } from './UnloadedPill';

type Props = {
  readonly view: PillView;
  readonly card: CardView;
  readonly children: ReactNode;
};

export const PillBar = ({ view, card, children }: Props) => (
  <div data-voice-anywhere="" className="flex min-w-0">
    {view.kind === 'listening' || view.kind === 'working' ? (
      <ListenPill
        said={view.said}
        pendingWords={view.kind === 'listening' ? view.pendingWords : ''}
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
    {view.kind === 'none' ? children : null}
    <p role="status" aria-live="polite" data-voice-announce="" className="sr-only">
      {floatAnnouncementOf({ view, card })}
    </p>
  </div>
);
