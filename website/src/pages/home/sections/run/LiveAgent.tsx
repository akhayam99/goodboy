import type { ReactNode } from 'react';
import { BrandMark, type BrandId } from '../../../../components/BrandIcons';

export type LiveState = 'waiting' | 'running' | 'done';

type Props = {
  readonly name: string;
  readonly job: string;
  readonly note: string;
  readonly brand: BrandId;
  readonly weight: string;
  readonly state: LiveState;
  readonly icon: ReactNode;
};

export const LiveAgent = ({ name, job, note, brand, weight, state, icon }: Props) => (
  <div className="liveAgent" data-state={state}>
    <span className="liveRing" aria-hidden="true">
      <svg viewBox="0 0 32 32">
        <circle cx="16" cy="16" r="14.5" />
        <circle className="liveArc" cx="16" cy="16" r="14.5" pathLength="100" />
      </svg>
      {icon}
    </span>
    <span className="liveAgentText">
      <span className="liveAgentHead">
        <b>{name}</b> {job}
      </span>
      <span className="liveAgentNote" key={note}>
        {note}
      </span>
    </span>
    <span className="liveAgentModel">
      <BrandMark brand={brand} size={14} className={`liveBrand liveBrand-${brand}`} />
      {weight}
    </span>
  </div>
);
