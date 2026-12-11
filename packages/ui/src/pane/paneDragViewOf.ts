import type { PaneDragView } from './paneDragStore';
import type { PaneDropTarget } from './paneDropTarget';
import { paneSpotsOf, type PaneSpot } from './paneSpotsOf';
import { paneZoneAt, type PaneCellBox } from './paneZoneAt';

type Params = {
  readonly id: string;
  readonly title: string;
  readonly x: number;
  readonly y: number;
  readonly cells: ReadonlyArray<PaneCellBox>;
  readonly spots: ReadonlyArray<PaneSpot> | null;
  readonly target: PaneDropTarget | null;
  readonly isDropping: boolean;
};

export const paneDragViewOf = ({
  id,
  title,
  x,
  y,
  cells,
  spots,
  target,
  isDropping,
}: Params): PaneDragView => {
  const zone = target === null ? null : paneZoneAt({ cells, x, y });
  const request = zone === null ? null : { id, zone };
  const judgement = target === null || request === null ? null : target.judge(request);
  return {
    id,
    title,
    x,
    y,
    stage: target?.stage() ?? null,
    cells,
    spots: spots ?? (target === null ? [] : paneSpotsOf({ cells, id, judge: target.judge })),
    zone,
    landing:
      target !== null && request !== null && judgement?.isAllowed === true
        ? target.landing(request)
        : null,
    isDropping,
    label: judgement?.isAllowed === true ? judgement.label : null,
    sentence: judgement?.isAllowed === false ? judgement.sentence : null,
  };
};
