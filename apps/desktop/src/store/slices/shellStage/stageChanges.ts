import {
  paneFitOf,
  paneFitSentenceOf,
  paneInsertBeside,
  paneLeavesOf,
  paneNeighbourOf,
  paneRemove,
  paneRemoveTool,
  paneReplace,
  paneSwap,
  paneToolsOf,
  paneWithWeights,
  type PaneNode,
  type PanePath,
  type PaneSide,
} from '@goodboy/ui';
import type { StageChange } from './changeShellStage';
import type { StageRefusal } from './stageRefusal';
import { stageToolTreeOf } from './stageToolTreeOf';
import { stageTreeWithSolo } from './stageTreeWithSolo';
import { stageTreeWithoutGone } from './stageTreeWithoutGone';
import { STAGE_ALREADY_HERE, STAGE_NOT_HERE, STAGE_TOOL_NOT_HERE } from './stageRefusals';
import type { StageFitHints } from './stageFitHintsOf';
import type { StageRoom } from './types';

const BIG_PX = 100000;

type BesideParams = {
  readonly anchorId: string;
  readonly sessionId: string;
  readonly side: PaneSide;
  readonly room: StageRoom | undefined;
  readonly hints: StageFitHints;
  readonly refusal: StageRefusal;
};

type LeafParams = {
  readonly tree: PaneNode;
  readonly id: string;
};

const hasLeaf = ({ tree, id }: LeafParams): boolean =>
  paneLeavesOf({ tree }).some((leaf) => leaf.id === id);

const besideChange =
  ({ anchorId, sessionId, side, room, hints, refusal }: BesideParams): StageChange =>
  ({ tree: current }) => {
    if (anchorId === sessionId) {
      refusal.sentence = STAGE_ALREADY_HERE;
      return undefined;
    }
    const base: PaneNode = stageTreeWithSolo({ tree: current, soloId: anchorId }) ?? {
      kind: 'leaf',
      id: anchorId,
    };
    if (!hasLeaf({ tree: base, id: anchorId })) {
      refusal.sentence = STAGE_NOT_HERE;
      return undefined;
    }
    const without = hasLeaf({ tree: base, id: sessionId })
      ? paneRemove({ tree: base, id: sessionId })
      : base;
    if (without === null || !hasLeaf({ tree: without, id: anchorId })) {
      refusal.sentence = STAGE_NOT_HERE;
      return undefined;
    }
    const next = paneInsertBeside({ tree: without, anchorId, id: sessionId, side });
    const fit = paneFitOf({
      tree: next,
      width: room?.width ?? BIG_PX,
      height: room?.height ?? BIG_PX,
    });
    if (fit !== 'fits') {
      refusal.sentence = paneFitSentenceOf({ fit, ...hints });
      return undefined;
    }
    return next;
  };

type HereParams = {
  readonly targetId: string;
  readonly sessionId: string;
  readonly refusal: StageRefusal;
};

const showHereChange =
  ({ targetId, sessionId, refusal }: HereParams): StageChange =>
  ({ tree: current }) => {
    if (current === null || !hasLeaf({ tree: current, id: targetId })) {
      refusal.sentence = STAGE_NOT_HERE;
      return undefined;
    }
    if (targetId === sessionId) {
      refusal.sentence = STAGE_ALREADY_HERE;
      return undefined;
    }
    if (hasLeaf({ tree: current, id: sessionId })) {
      return paneSwap({ tree: current, first: targetId, second: sessionId });
    }
    return paneReplace({ tree: current, from: targetId, to: sessionId });
  };

type SwapParams = {
  readonly first: string;
  readonly second: string;
  readonly refusal: StageRefusal;
};

const swapChange =
  ({ first, second, refusal }: SwapParams): StageChange =>
  ({ tree: current }) => {
    if (
      current === null ||
      !hasLeaf({ tree: current, id: first }) ||
      !hasLeaf({ tree: current, id: second })
    ) {
      refusal.sentence = STAGE_NOT_HERE;
      return undefined;
    }
    return paneSwap({ tree: current, first, second });
  };

type CloseParams = {
  readonly sessionId: string;
  readonly refusal: StageRefusal;
};

const closeChange =
  ({ sessionId, refusal }: CloseParams): StageChange =>
  ({ tree: current }) => {
    if (current === null || !hasLeaf({ tree: current, id: sessionId })) {
      refusal.sentence = STAGE_NOT_HERE;
      return undefined;
    }
    return paneRemove({ tree: current, id: sessionId });
  };

type ResizeParams = {
  readonly path: PanePath;
  readonly weights: ReadonlyArray<number>;
};

const resizeChange =
  ({ path, weights }: ResizeParams): StageChange =>
  ({ tree: current }) =>
    current === null ? undefined : paneWithWeights({ tree: current, path, weights });

type MoveParams = {
  readonly sessionId: string;
  readonly side: PaneSide;
  readonly refusal: StageRefusal;
};

const moveChange =
  ({ sessionId, side, refusal }: MoveParams): StageChange =>
  ({ tree: current }) => {
    const neighbour = paneNeighbourOf({ tree: current, fromId: sessionId, side });
    if (current === null || neighbour === null) {
      refusal.sentence = STAGE_NOT_HERE;
      return undefined;
    }
    return paneSwap({ tree: current, first: sessionId, second: neighbour });
  };

type ToolBesideParams = {
  readonly soloId: string | null;
  readonly anchorId: string;
  readonly key: string;
  readonly side: PaneSide;
  readonly room: StageRoom | undefined;
  readonly hints: StageFitHints;
  readonly refusal: StageRefusal;
};

const toolBesideChange =
  ({ soloId, anchorId, key, side, room, hints, refusal }: ToolBesideParams): StageChange =>
  ({ tree: current }) => {
    const solo: PaneNode | null = soloId === null ? null : { kind: 'leaf', id: soloId };
    const tree = stageTreeWithSolo({ tree: current, soloId }) ?? solo;
    const result = stageToolTreeOf({ tree, key, anchorId, side, room, hints });
    if (result.tree === null) {
      refusal.sentence = result.sentence;
      return undefined;
    }
    return result.tree;
  };

type ToolOutParams = {
  readonly key: string;
  readonly refusal: StageRefusal;
};

const toolOutChange =
  ({ key, refusal }: ToolOutParams): StageChange =>
  ({ tree: current }) => {
    if (current === null || !paneToolsOf({ tree: current }).some((tool) => tool.key === key)) {
      refusal.sentence = STAGE_TOOL_NOT_HERE;
      return undefined;
    }
    return paneRemoveTool({ tree: current, key });
  };

type RetireParams = {
  readonly keys: ReadonlyArray<string>;
};

const retireChange =
  ({ keys }: RetireParams): StageChange =>
  ({ tree: current }) => {
    if (current === null) {
      return undefined;
    }
    const held = paneToolsOf({ tree: current }).map((tool) => tool.key);
    const retired = keys.filter((key) => held.includes(key));
    if (retired.length === 0) {
      return undefined;
    }
    return retired.reduce<PaneNode | null>(
      (tree, key) => (tree === null ? null : paneRemoveTool({ tree, key })),
      current,
    );
  };

type GoneParams = {
  readonly liveIds: ReadonlySet<string>;
  readonly gone: { count: number };
};

const goneChange =
  ({ liveIds, gone }: GoneParams): StageChange =>
  ({ tree: current }) => {
    if (current === null) {
      return undefined;
    }
    const { tree, goneCount } = stageTreeWithoutGone({ tree: current, liveIds });
    if (goneCount === 0) {
      return undefined;
    }
    gone.count = goneCount;
    return tree;
  };

export const stageChanges = {
  beside: besideChange,
  showHere: showHereChange,
  swap: swapChange,
  close: closeChange,
  resize: resizeChange,
  move: moveChange,
  toolBeside: toolBesideChange,
  toolOut: toolOutChange,
  retire: retireChange,
  gone: goneChange,
};
