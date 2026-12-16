import { describe, expect, it } from 'vitest';
import { paneSpotsOf } from '../pane/paneSpotsOf';
import type { PaneDropRequest, PaneJudgement } from '../pane/paneDropTarget';

const CELLS = [
  { id: 'a', rect: { x: 0, y: 0, width: 600, height: 400 } },
  { id: 'b', rect: { x: 608, y: 0, width: 600, height: 400 } },
];

const ALLOWED: PaneJudgement = { isAllowed: true, label: 'ok' };
const REFUSED: PaneJudgement = { isAllowed: false, sentence: 'no' };

describe('paneSpotsOf', () => {
  it('offers four sides and a swap on every cell the model can honour', () => {
    const spots = paneSpotsOf({ cells: CELLS, id: 'c', judge: () => ALLOWED });
    expect(spots).toHaveLength(10);
    expect(spots.filter((spot) => spot.anchorId === 'a').map((spot) => spot.side)).toEqual([
      'left',
      'right',
      'top',
      'bottom',
      null,
    ]);
  });

  it('leaves out a spot the judge refuses, and the whole dragged cell', () => {
    const judge = ({ id, zone }: PaneDropRequest): PaneJudgement => {
      const anchor = zone.kind === 'edge' ? zone.anchorId : zone.targetId;
      if (anchor === id) {
        return REFUSED;
      }
      return zone.kind === 'edge' && zone.side === 'top' ? REFUSED : ALLOWED;
    };
    const spots = paneSpotsOf({ cells: CELLS, id: 'a', judge });
    expect(spots.every((spot) => spot.anchorId === 'b')).toBe(true);
    expect(spots.map((spot) => spot.side)).toEqual(['left', 'right', 'bottom', null]);
  });

  it('puts each edge spot at a thin bar inside its cell and the swap spot on the whole cell', () => {
    const spots = paneSpotsOf({ cells: CELLS, id: 'c', judge: () => ALLOWED });
    expect(spots[0]?.rect).toEqual({ x: 4, y: 80, width: 3, height: 240 });
    expect(spots[4]?.rect).toEqual(CELLS[0]?.rect);
  });
});
