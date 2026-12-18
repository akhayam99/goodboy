import type { ReactNode } from 'react';
import { floatAnnouncementOf } from '../../floatAnnouncementOf';
import type { PillView } from '../../pillViewOf';
import { ListenPill } from './ListenPill';
import { UnloadedPill } from './UnloadedPill';

type Props = {
  readonly view: PillView;
  readonly children: ReactNode;
};

export const PillBar = ({ view, children }: Props) => (
  <div data-voice-anywhere="" className="flex min-w-0">
    {view.kind === 'listening' ? (
      <ListenPill said={view.said} partial={view.partial} isWorking={false} />
    ) : null}
    {view.kind === 'working' ? <ListenPill said={view.said} partial="" isWorking /> : null}
    {view.kind === 'dictating' ? (
      <ListenPill said="" partial={view.partial} isWorking={false} dictationName={view.name} />
    ) : null}
    {view.kind === 'unloaded' ? <UnloadedPill heardId={view.heardId} said={view.said} /> : null}
    {view.kind === 'none' ? children : null}
    <p role="status" aria-live="polite" data-voice-announce="" className="sr-only">
      {floatAnnouncementOf({ view })}
    </p>
  </div>
);
