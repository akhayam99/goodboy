import { describe, expect, it } from 'vitest';
import type { PaneDropRequest, PaneJudgement, PaneLanding } from '../pane/paneDropTarget';
import { paneDragViewOf } from '../pane/paneDragViewOf';
import { paneMarksOf } from '../pane/paneMarksOf';
import { paneNearMarksOf } from '../pane/paneNearMarksOf';
import { paneZoneAt } from '../pane/paneZoneAt';

const CELLS = [
  { id: 'a', rect: { x: 0, y: 0, width: 600, height: 400 } },
  { id: 'b', rect: { x: 608, y: 0, width: 600, height: 400 } },
];

const ALLOWED: PaneJudgement = { isAllowed: true, label: 'ok' };
const REFUSED: PaneJudgement = { isAllowed: false, sentence: 'no' };

const landingOf = ({ zone }: PaneDropRequest): ReadonlyArray<PaneLanding> => {
  const isBetween = zone.kind === 'edge' && zone.anchorId === 'a' && zone.side === 'right';
  const isTwin = zone.kind === 'edge' && zone.anchorId === 'b' && zone.side === 'left';
  const key = isBetween || isTwin ? 'between' : JSON.stringify(zone);
  return [{ id: key, rect: { x: 0, y: 0, width: 1, height: 1 } }];
};

const allowAll = (): PaneJudgement => ALLOWED;

describe('paneMarksOf', () => {
  it('merges the right edge of one cell and the left edge of the next into one seam', () => {
    const { marks, seams } = paneMarksOf({
      cells: CELLS,
      id: 'c',
      judge: allowAll,
      landing: landingOf,
    });
    expect(seams).toHaveLength(1);
    expect(marks.filter((mark) => mark.isSeam)).toHaveLength(1);
    const ids = marks.map((mark) => mark.id);
    expect(ids).toContain('a:right');
    expect(ids).not.toContain('b:left');
    expect(marks.find((mark) => mark.isSeam)?.bar).toMatchObject({ x: 602.5, width: 3 });
  });

  it('keeps both edges when they would not give the same layout', () => {
    const { marks, seams } = paneMarksOf({
      cells: CELLS,
      id: 'c',
      judge: allowAll,
      landing: ({ zone }) => [
        { id: JSON.stringify(zone), rect: { x: 0, y: 0, width: 1, height: 1 } },
      ],
    });
    expect(seams).toHaveLength(0);
    expect(marks.map((mark) => mark.id)).toEqual(expect.arrayContaining(['a:right', 'b:left']));
  });

  it('draws only what the judge accepts, and never the dragged cell', () => {
    const judge = ({ id, zone }: PaneDropRequest): PaneJudgement => {
      const anchor = zone.kind === 'edge' ? zone.anchorId : zone.targetId;
      if (anchor === id) {
        return REFUSED;
      }
      return zone.kind === 'edge' && zone.side === 'top' ? REFUSED : ALLOWED;
    };
    const { marks } = paneMarksOf({ cells: CELLS, id: 'a', judge, landing: landingOf });
    expect(marks.every((mark) => mark.zone.kind === 'swap' || mark.zone.anchorId === 'b')).toBe(
      true,
    );
    expect(marks.some((mark) => mark.zone.kind === 'edge' && mark.zone.side === 'top')).toBe(false);
  });

  it('turns the pointer in the gap and 20 px each side into the seam', () => {
    const set = paneMarksOf({ cells: CELLS, id: 'c', judge: allowAll, landing: landingOf });
    const inGap = paneZoneAt({ cells: CELLS, seams: set.seams, x: 604, y: 200, previous: null });
    const nearB = paneZoneAt({ cells: CELLS, seams: set.seams, x: 700, y: 200, previous: null });
    expect(inGap?.kind === 'edge' && `${inGap.anchorId}:${inGap.side}`).toBe('a:right');
    expect(nearB?.kind === 'edge' && `${nearB.anchorId}:${nearB.side}`).toBe('a:right');
  });
  it('hands the judge both cells of the gap, so the chip can name the two', () => {
    const set = paneMarksOf({ cells: CELLS, id: 'c', judge: allowAll, landing: landingOf });
    const view = paneDragViewOf({
      id: 'c',
      title: 'Acme',
      x: 604,
      y: 200,
      cells: CELLS,
      set,
      previous: null,
      isAll: false,
      isDropping: false,
      target: {
        cells: () => CELLS,
        stage: () => null,
        judge: (request) => ({
          isAllowed: true,
          label: `${request.zone.kind}:${request.twinId ?? 'none'}`,
        }),
        landing: landingOf,
        element: () => null,
        onDrop: () => true,
      },
    });
    expect(view.label).toBe('edge:b');
  });
});

describe('paneNearMarksOf', () => {
  const four = [...CELLS, { id: 'c', rect: { x: 1216, y: 0, width: 600, height: 400 } }];

  it('draws the bars of the cell under the pointer and the seams within 160 px', () => {
    const set = paneMarksOf({ cells: four, id: 'd', judge: allowAll, landing: landingOf });
    const near = paneNearMarksOf({
      marks: set.marks,
      cells: four,
      x: 300,
      y: 200,
      zone: null,
      isAll: false,
    });
    expect(near.length).toBeLessThanOrEqual(4);
    expect(near.every((mark) => mark.zone.kind === 'edge')).toBe(true);
  });

  it('shows every valid target from the lift when three or fewer exist', () => {
    const judge = ({ zone }: PaneDropRequest): PaneJudgement =>
      zone.kind === 'edge' && zone.anchorId === 'a' && zone.side !== 'top' ? ALLOWED : REFUSED;
    const set = paneMarksOf({ cells: CELLS, id: 'c', judge, landing: landingOf });
    const near = paneNearMarksOf({
      marks: set.marks,
      cells: CELLS,
      x: 900,
      y: 200,
      zone: null,
      isAll: false,
    });
    expect(near).toHaveLength(3);
  });

  it('keeps a far seam quiet when more than three targets exist in all', () => {
    const set = paneMarksOf({ cells: CELLS, id: 'c', judge: allowAll, landing: landingOf });
    const near = paneNearMarksOf({
      marks: set.marks,
      cells: CELLS,
      x: 2000,
      y: 200,
      zone: null,
      isAll: false,
    });
    expect(set.marks.filter((mark) => mark.bar !== null).length).toBeGreaterThan(3);
    expect(near).toHaveLength(0);
  });

  it('shows every valid target when the keyboard lifted', () => {
    const set = paneMarksOf({ cells: four, id: 'd', judge: allowAll, landing: landingOf });
    const near = paneNearMarksOf({
      marks: set.marks,
      cells: four,
      x: 300,
      y: 200,
      zone: null,
      isAll: true,
    });
    expect(near).toHaveLength(set.marks.filter((mark) => mark.bar !== null).length);
  });
});
