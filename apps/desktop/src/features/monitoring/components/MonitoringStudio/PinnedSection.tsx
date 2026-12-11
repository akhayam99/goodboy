import { SectionHeader } from '@goodboy/ui';
import type { MonitorProcess, PortRow } from '@goodboy/core/monitoring';
import { PinnedRow } from './PinnedRow';

type Props = {
  readonly rows: ReadonlyArray<PortRow>;
  readonly processOf: (pid: number | null) => MonitorProcess | null;
  readonly now: number;
};

export const PinnedSection = ({ rows, processOf, now }: Props) => (
  <section aria-label="Pinned" className="flex flex-col gap-tight">
    <div className="px-2">
      <SectionHeader label="Pinned" headingLevel={2} />
    </div>
    <ul className="flex flex-col">
      {rows.map((row) => (
        <PinnedRow key={row.key} row={row} process={processOf(row.pid)} now={now} />
      ))}
    </ul>
  </section>
);
