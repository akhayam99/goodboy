import type { ReactNode, RefCallback } from 'react';
import type { Session } from '@goodboy/types';
import { SessionLimitSetting } from './SessionLimitSetting';

type Props = {
  readonly session: Session;
  readonly kind: ReactNode;
  readonly asksSlotRef: RefCallback<HTMLElement>;
};

export const AgentSettingsLine = ({ session, kind, asksSlotRef }: Props) => (
  <div
    role="group"
    aria-label="Run settings"
    data-agent-settings=""
    className="flex min-w-0 flex-wrap items-center gap-1 text-meta"
  >
    {kind}
    <span
      ref={asksSlotRef}
      data-settings-slot="asks"
      className="inline-flex items-center gap-1 empty:hidden"
    />
    <SessionLimitSetting sessionId={session.id} />
  </div>
);
