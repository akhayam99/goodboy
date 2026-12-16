import { SpineDot } from './SpineDot';
import { SpineTrail } from './SpineTrail';
import { SPINE_GUTTER_PX } from './spineLayout';
import type { SpineFactData } from './activityTypes';

export type SpineFactRowProps = SpineFactData;

export const SpineFactRow = ({ id, time, content, action, verbs }: SpineFactRowProps) => (
  <li data-spine-fact={id} className="group/spine flex flex-col">
    <div data-spine-node={id} className="flex min-h-9 items-center gap-x-tight">
      <span aria-hidden className="relative self-stretch" style={{ width: SPINE_GUTTER_PX }}>
        <SpineDot tone="fact" lane={0} />
      </span>
      <span className="w-11 shrink-0 text-right text-meta tabular-nums text-faint-foreground">
        {time}
      </span>
      <span className="min-w-0 flex-1 py-2 text-ui text-faint-foreground">{content}</span>
      <SpineTrail action={action} verbs={verbs} />
    </div>
  </li>
);
