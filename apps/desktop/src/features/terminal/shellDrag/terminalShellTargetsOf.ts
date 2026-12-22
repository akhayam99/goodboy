import type { PaneRect } from '@goodboy/ui';
import type { DockGhostPlace } from '@goodboy/ui/drop-marks';
import type { TerminalTabId } from '../../../shared/types/terminal';
import type { TerminalPanelKey, TerminalPanelSide } from '../../../store/slices/drawer/state';
import { canSplitTerminalPanel } from '../canSplitTerminalPanel';
import type { TerminalShellDropTarget } from './terminalShellDropTarget';

const HIT_HALF_WIDTH_PX = 30;
const LINE_WIDTH_PX = 2;
const EDGE_BAR_PX = 3;
const HEAD_ROOM_PX = 40;
const SIDE_SHARE = 0.72;
const BAR_INSET_PX = 12;

export type TerminalShellTab = {
  readonly id: TerminalTabId;
  readonly rect: PaneRect;
};

export type TerminalShellStrip = {
  readonly panelKey: TerminalPanelKey;
  readonly name: string;
  readonly head: PaneRect;
  readonly tabs: ReadonlyArray<TerminalShellTab>;
};

export type TerminalShellLanding = {
  readonly isFitting: boolean;
  readonly rect: PaneRect | null;
  readonly places?: ReadonlyArray<DockGhostPlace>;
};

type LandingParams = {
  readonly from: TerminalPanelKey;
  readonly side: TerminalPanelSide;
};

type Params = {
  readonly shellId: TerminalTabId;
  readonly strips: ReadonlyArray<TerminalShellStrip>;
  readonly cells: Readonly<Partial<Record<TerminalPanelKey, PaneRect>>>;
  readonly landingOf?: (params: LandingParams) => TerminalShellLanding;
};

const FITTING: TerminalShellLanding = { isFitting: true, rect: null };

type StripParams = {
  readonly strip: TerminalShellStrip;
  readonly source: TerminalPanelKey;
  readonly shellId: TerminalTabId;
  readonly canLeave: boolean;
};

const dropWordsOf = ({ strip, source, index }: DropWordsParams): string =>
  strip.panelKey === source
    ? `Position ${index + 1} in this Terminal`
    : `Join Terminal, ${strip.name}, position ${index + 1}`;

type DropWordsParams = {
  readonly strip: TerminalShellStrip;
  readonly source: TerminalPanelKey;
  readonly index: number;
};

const stripTargetsOf = ({
  strip,
  source,
  shellId,
  canLeave,
}: StripParams): ReadonlyArray<TerminalShellDropTarget> => {
  if (strip.panelKey !== source && !canLeave) {
    return [];
  }
  const own = strip.tabs.findIndex((tab) => tab.id === shellId);
  const others = strip.tabs.filter((tab) => tab.id !== shellId);
  const edges = others.map((tab) => tab.rect.x - 2);
  const last = others.at(-1);
  const xs =
    last === undefined ? [strip.head.x + 10] : [...edges, last.rect.x + last.rect.width + 1];
  return xs.flatMap((x, index): ReadonlyArray<TerminalShellDropTarget> =>
    strip.panelKey === source && index === own
      ? []
      : [
          {
            kind: 'strip',
            id: `${strip.panelKey}:${index}`,
            panelKey: strip.panelKey,
            index,
            line: { x, y: strip.head.y, width: LINE_WIDTH_PX, height: strip.head.height },
            wash: strip.head,
            hit: {
              x: x - HIT_HALF_WIDTH_PX,
              y: strip.head.y,
              width: HIT_HALF_WIDTH_PX * 2,
              height: strip.head.height,
            },
            words: dropWordsOf({ strip, source, index }),
          },
        ],
  );
};

export const terminalShellTargetsOf = ({
  shellId,
  strips,
  cells,
  landingOf = () => FITTING,
}: Params): ReadonlyArray<TerminalShellDropTarget> => {
  const home = strips.find((strip) => strip.tabs.some((tab) => tab.id === shellId));
  if (home === undefined) {
    return [];
  }
  const canLeave = home.tabs.length > 1 || home.panelKey !== 'terminal';
  const cell = cells[home.panelKey] ?? null;
  const canTear =
    canSplitTerminalPanel({ panelCount: strips.length, shellCount: home.tabs.length }) &&
    cell !== null;
  const joins = strips.flatMap((strip) =>
    stripTargetsOf({ strip, source: home.panelKey, shellId, canLeave }),
  );
  if (!canTear || cell === null) {
    return joins;
  }
  const right = landingOf({ from: home.panelKey, side: 'right' });
  const down = landingOf({ from: home.panelKey, side: 'down' });
  const edges: ReadonlyArray<TerminalShellDropTarget> = [
    {
      kind: 'edge',
      id: 'edge:right',
      side: 'right',
      bar: {
        x: cell.x + cell.width - 6,
        y: cell.y + 52,
        width: EDGE_BAR_PX,
        height: Math.max(0, cell.height - 64),
      },
      ...(right.places !== undefined && { places: right.places }),
      landing: right.rect ?? {
        x: cell.x + cell.width / 2,
        y: cell.y,
        width: cell.width / 2,
        height: cell.height,
      },
      hit: {
        x: cell.x + cell.width * SIDE_SHARE,
        y: cell.y + HEAD_ROOM_PX,
        width: cell.width * (1 - SIDE_SHARE),
        height: Math.max(0, cell.height - HEAD_ROOM_PX),
      },
      words: 'Right of Terminal, new panel',
    },
    {
      kind: 'edge',
      id: 'edge:down',
      side: 'down',
      bar: {
        x: cell.x + BAR_INSET_PX,
        y: cell.y + cell.height - 6,
        width: Math.max(0, cell.width - BAR_INSET_PX * 2),
        height: EDGE_BAR_PX,
      },
      ...(down.places !== undefined && { places: down.places }),
      landing: down.rect ?? {
        x: cell.x,
        y: cell.y + cell.height / 2,
        width: cell.width,
        height: cell.height / 2,
      },
      hit: {
        x: cell.x,
        y: cell.y + cell.height * SIDE_SHARE,
        width: cell.width * SIDE_SHARE,
        height: cell.height * (1 - SIDE_SHARE),
      },
      words: 'Under Terminal, new panel',
    },
  ];
  return [
    ...joins,
    ...edges.filter((edge) =>
      edge.kind === 'edge' && edge.side === 'right' ? right.isFitting : down.isFitting,
    ),
  ];
};
