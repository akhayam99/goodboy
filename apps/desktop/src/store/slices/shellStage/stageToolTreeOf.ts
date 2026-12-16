import {
  paneFitOf,
  paneFitSentenceOf,
  paneInsertToolBeside,
  paneLeavesOf,
  paneRemoveTool,
  paneToolsOf,
  type PaneNode,
  type PaneSide,
} from '@goodboy/ui';
import { stageGuestKeyOf } from './stageGuestKeyOf';
import { STAGE_NOT_GUEST, STAGE_NOT_HERE } from './stageRefusals';
import type { StageFitHints } from './stageFitHintsOf';
import type { StageRoom } from './types';

const BIG_PX = 100000;

type Params = {
  readonly tree: PaneNode | null;
  readonly key: string;
  readonly anchorId: string;
  readonly side: PaneSide;
  readonly room: StageRoom | undefined;
  readonly hints: StageFitHints;
};

export type StageToolTree =
  | { readonly tree: PaneNode; readonly sentence: null }
  | { readonly tree: null; readonly sentence: string };

type HasParams = {
  readonly tree: PaneNode;
  readonly id: string;
};

const hasAnchor = ({ tree, id }: HasParams): boolean =>
  paneLeavesOf({ tree }).some((leaf) => leaf.id === id) ||
  paneToolsOf({ tree }).some((tool) => tool.key === id);

export const stageToolTreeOf = ({
  tree,
  key,
  anchorId,
  side,
  room,
  hints,
}: Params): StageToolTree => {
  if (!stageGuestKeyOf({ key })) {
    return { tree: null, sentence: STAGE_NOT_GUEST };
  }
  if (tree === null || anchorId === key) {
    return { tree: null, sentence: STAGE_NOT_HERE };
  }
  const without = paneRemoveTool({ tree, key });
  if (without === null || !hasAnchor({ tree: without, id: anchorId })) {
    return { tree: null, sentence: STAGE_NOT_HERE };
  }
  const next = paneInsertToolBeside({ tree: without, anchorId, key, side });
  const fit = paneFitOf({
    tree: next,
    width: room?.width ?? BIG_PX,
    height: room?.height ?? BIG_PX,
  });
  if (fit !== 'fits') {
    return { tree: null, sentence: paneFitSentenceOf({ fit, ...hints }) };
  }
  return { tree: next, sentence: null };
};
