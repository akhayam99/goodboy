import {
  paneFitOf,
  paneFitSentenceOf,
  paneLeavesOf,
  type PaneJudgement,
  type PaneNode,
  type PaneZone,
} from '@goodboy/ui';
import { treesAreEqual } from '../../../../store/slices/shellStage/treesAreEqual';
import { stageEdgeTreeOf } from './stageEdgeTreeOf';
import { stageSideNameOf } from './stageSideNameOf';

type Params = {
  readonly tree: PaneNode | null;
  readonly anchorId: string | null;
  readonly draggedId: string;
  readonly isDraggedKnown: boolean;
  readonly zone: PaneZone;
  readonly width: number;
  readonly height: number;
};

export const stageJudgementOf = ({
  tree,
  anchorId,
  draggedId,
  isDraggedKnown,
  zone,
  width,
  height,
}: Params): PaneJudgement => {
  if (!isDraggedKnown) {
    return { isAllowed: false, sentence: 'That session belongs to another workspace.' };
  }
  if (anchorId === null) {
    return { isAllowed: true, label: 'Open here' };
  }
  if (zone.kind === 'swap') {
    const isOnStage = tree !== null && paneLeavesOf({ tree }).some((leaf) => leaf.id === draggedId);
    if (zone.targetId === draggedId) {
      return { isAllowed: false, sentence: 'That session is already open here.' };
    }
    return { isAllowed: true, label: isOnStage ? 'Swap places' : 'Show here' };
  }
  if (zone.anchorId === draggedId) {
    return { isAllowed: false, sentence: 'That session is already open here.' };
  }
  const next = stageEdgeTreeOf({
    tree,
    anchorId: zone.anchorId,
    draggedId,
    side: zone.side,
  });
  if (next === null) {
    return { isAllowed: false, sentence: 'That session is already open here.' };
  }
  if (tree !== null && treesAreEqual({ first: tree, second: next })) {
    return { isAllowed: false, sentence: 'That session is already open here.' };
  }
  const fit = paneFitOf({ tree: next, width, height });
  if (fit !== 'fits') {
    return { isAllowed: false, sentence: paneFitSentenceOf({ fit }) };
  }
  return { isAllowed: true, label: stageSideNameOf({ side: zone.side }) };
};
