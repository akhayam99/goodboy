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
  readonly keyboard?: { readonly zone: PaneZone | null };
  readonly held?: PaneZone | null;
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
  keyboard,
  held = null,
}: Params): PaneDragView => {
  const pointed = target === null ? null : paneZoneAt({ cells, seams: set.seams, x, y, previous });
  const zone = keyboard === undefined ? (held ?? pointed) : keyboard.zone;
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
    marks: paneNearMarksOf({
      marks: set.marks,
      cells,
      x,
      y,
      zone,
      isAll: isAll || keyboard !== undefined,
    }),
    zone,
    landing:
      target !== null && request !== null && judgement?.isAllowed === true
        ? target.landing(request)
        : null,
    isDropping,
    isKeyboard: keyboard !== undefined,
    label: judgement?.isAllowed === true ? judgement.label : null,
    sentence: judgement?.isAllowed === false ? judgement.sentence : null,
  };
};
