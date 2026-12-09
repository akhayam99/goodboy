import type { ReactElement } from 'react';
import { Skeleton, SkeletonText } from '@goodboy/ui';

export type PlaceShape = 'rows' | 'prose' | 'room' | 'terminal' | 'cards' | 'drawer' | 'panel';

const ROWS = [0, 1, 2, 3, 4, 5, 6, 7];
const BLOCKS = [0, 1, 2];
const CARDS = [0, 1, 2, 3];
const TABS = [0, 1, 2];

export const PLACE_SKELETON_BODIES: Readonly<Record<PlaceShape, ReactElement>> = {
  rows: (
    <div className="flex flex-col gap-1">
      {ROWS.map((row) => (
        <div key={row} className="flex min-h-8 min-w-0 items-center gap-tight px-2">
          <Skeleton className="size-4 shrink-0 rounded-full" />
          <Skeleton className="h-3 w-1/2 rounded-sm" />
          <span className="flex-1" />
          <Skeleton className="h-3 w-16 rounded-sm" />
        </div>
      ))}
    </div>
  ),
  prose: (
    <div className="flex flex-col gap-section">
      {BLOCKS.map((block) => (
        <div key={block} className="flex flex-col gap-tight">
          <Skeleton className="h-4 w-1/3" />
          <SkeletonText lines={3} />
        </div>
      ))}
    </div>
  ),
  room: (
    <div className="flex flex-col gap-default">
      <div className="flex min-h-8 items-center gap-tight">
        <Skeleton className="size-6 shrink-0 rounded-full" />
        <Skeleton className="h-4 w-40" />
      </div>
      {BLOCKS.map((block) => (
        <div key={block} className="flex min-w-0 items-start gap-tight">
          <Skeleton className="size-6 shrink-0 rounded-full" />
          <SkeletonText className="min-w-0 flex-1" lines={2} />
        </div>
      ))}
      <Skeleton className="h-20 w-full rounded-lg" />
    </div>
  ),
  terminal: (
    <div className="flex flex-col gap-default">
      <div className="flex items-center gap-tight">
        {TABS.map((tab) => (
          <Skeleton key={tab} className="h-6 w-20 rounded-md" />
        ))}
      </div>
      <Skeleton className="h-64 w-full rounded-md" />
    </div>
  ),
  cards: (
    <div className="grid grid-cols-2 gap-default lg:grid-cols-4">
      {CARDS.map((card) => (
        <Skeleton key={card} className="h-20 rounded-lg" />
      ))}
    </div>
  ),
  drawer: (
    <div className="flex flex-col gap-section p-default">
      <div className="flex min-h-8 items-center gap-tight">
        <Skeleton className="h-4 w-40" />
        <span className="flex-1" />
        <Skeleton className="size-6 shrink-0 rounded-md" />
      </div>
      {BLOCKS.map((block) => (
        <div key={block} className="flex flex-col gap-tight">
          <Skeleton className="h-4 w-1/3" />
          <SkeletonText lines={3} />
        </div>
      ))}
    </div>
  ),
  panel: (
    <div className="flex flex-col gap-default p-default">
      <Skeleton className="h-4 w-1/3" />
      <SkeletonText lines={2} />
      <Skeleton className="h-9 w-full rounded-md" />
    </div>
  ),
};
