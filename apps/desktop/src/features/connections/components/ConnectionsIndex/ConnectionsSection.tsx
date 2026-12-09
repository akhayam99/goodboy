import type { ReactNode } from 'react';
import { EmptyLine, Eyebrow, SectionHeader } from '@goodboy/ui';

type Props = {
  readonly id: 'providers' | 'tools';
  readonly label: string;
  readonly place?: string;
  readonly action?: ReactNode;
  readonly tiles: ReadonlyArray<ReactNode>;
  readonly setup: ReadonlyArray<ReactNode>;
  readonly empty: string | null;
};

const NOT_SET_UP = 'Not set up';

const TILE_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(15.5rem,1fr))] gap-default';

export const ConnectionsSection = ({ id, label, place, action, tiles, setup, empty }: Props) => (
  <section aria-label={label} data-connections-group={id} className="flex flex-col gap-section">
    <div className="flex flex-col gap-tight">
      <SectionHeader
        label={label}
        headingLevel={2}
        meta={
          place === undefined ? undefined : (
            <span className="text-meta text-faint-foreground">{place}</span>
          )
        }
        action={action}
      />
      {tiles.length > 0 ? <div className={TILE_GRID}>{tiles}</div> : null}
      {tiles.length === 0 && empty !== null ? <EmptyLine>{empty}</EmptyLine> : null}
    </div>
    {setup.length > 0 ? (
      <div role="group" aria-label={NOT_SET_UP} className="flex flex-col gap-tight">
        <Eyebrow label={NOT_SET_UP} />
        <div className={TILE_GRID}>{setup}</div>
      </div>
    ) : null}
  </section>
);
