import type { ReactNode } from 'react';
import { tintClasses } from '@goodboy/ui';
import { AUTO_STATE_TONE } from './autoStateTone';

type Props = {
  readonly version: number;
  readonly openPlan: ReactNode;
};

export const AutoDockPlanReading = ({ version, openPlan }: Props) => (
  <div
    data-dock-plan="reading"
    className="flex min-h-7 min-w-0 flex-wrap items-center gap-tight text-meta"
  >
    <span role="status" aria-live="polite" className={tintClasses(AUTO_STATE_TONE.running).text}>
      {`Plan v${version} waits. The Lead is reading your message.`}
    </span>
    <span className="flex-1" />
    {openPlan}
  </div>
);
