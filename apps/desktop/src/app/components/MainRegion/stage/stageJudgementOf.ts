import {
  paneFitOf,
  paneFitSentenceOf,
  paneInsertBeside,
  paneLeavesOf,
  paneRemove,
  type PaneJudgement,
  type PaneNode,
  type PaneZone,
} from '@goodboy/ui';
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

const CENTER_SENTENCE =
  'Two sessions stay apart. Drop on a side to open it beside, or on the head of the other to swap.';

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
  if (zone.kind === 'center') {
    return { isAllowed: false, sentence: CENTER_SENTENCE };
  }
  if (zone.anchorId === draggedId) {
    return { isAllowed: false, sentence: 'That session is already open here.' };
  }
  const base: PaneNode = tree ?? { kind: 'leaf', id: zone.anchorId };
  const without = paneLeavesOf({ tree: base }).some((leaf) => leaf.id === draggedId)
    ? paneRemove({ tree: base, id: draggedId })
    : base;
  if (without === null) {
    return { isAllowed: false, sentence: 'That session is already open here.' };
  }
  const next = paneInsertBeside({
    tree: without,
    anchorId: zone.anchorId,
    id: draggedId,
    side: zone.side,
  });
  const fit = paneFitOf({ tree: next, width, height });
  if (fit !== 'fits') {
    return { isAllowed: false, sentence: paneFitSentenceOf({ fit }) };
  }
  return { isAllowed: true, label: stageSideNameOf({ side: zone.side }) };
};
