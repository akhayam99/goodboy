import { SectionLabel } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { BeforeCallRow } from './BeforeCallRow';

type Props = {
  readonly sessions: ReadonlyArray<Session>;
};

const LABEL = 'Needs you before the call';

export const BeforeCallBlock = ({ sessions }: Props) => (
  <section aria-label={LABEL} data-before-call-block="" className="flex min-w-0 flex-col gap-tight">
    <SectionLabel label={LABEL} headingLevel={3} />
    <ul className="flex min-w-0 flex-col gap-tight">
      {sessions.map((session) => (
        <BeforeCallRow key={session.id} session={session} />
      ))}
    </ul>
  </section>
);
