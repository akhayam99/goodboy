import type { PaneDragView } from './paneDragStore';
import type { PaneDropTarget } from './paneDropTarget';
import type { PaneMarkSet } from './paneMarksOf';
import { paneNearMarksOf } from './paneNearMarksOf';
import { paneZoneAt, type PaneCellBox, type PaneZone } from './paneZoneAt';
import { paneZoneKeyOf } from './paneZoneKeyOf';

type Params = {
  readonly id: string;
  readonly title: string;
  readonly x: number;
  readonly y: number;
  readonly cells: ReadonlyArray<PaneCellBox>;
  readonly set: PaneMarkSet;
  readonly previous: PaneZone | null;
  readonly isAll: boolean;
  readonly target: PaneDropTarget | null;
  readonly isDropping: boolean;
};

export const paneDragViewOf = ({
  id,
  title,
  x,
  y,
  cells,
  set,
  previous,
  isAll,
  target,
  isDropping,
}: Params): PaneDragView => {
  const zone = target === null ? null : paneZoneAt({ cells, seams: set.seams, x, y, previous });
  const key = paneZoneKeyOf({ zone });
  const twinId = set.seams.find((seam) => paneZoneKeyOf({ zone: seam.zone }) === key)?.twin
    .anchorId;
  const request = zone === null ? null : { id, zone, ...(twinId === undefined ? {} : { twinId }) };
  const judgement = target === null || request === null ? null : target.judge(request);
  return {
    id,
    title,
    x,
    y,
    cells,
    marks: paneNearMarksOf({ marks: set.marks, cells, x, y, zone, isAll }),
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
