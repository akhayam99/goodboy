import { paneLeavesOf } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import { useShortcut } from '../../../shared/keyboard/useShortcut';
import { useAppStore } from '../../../store';
import { selectStageTree } from '../../../shared/navigation/selectStageTree';
import { focusStageSession } from '../../../shared/navigation/focusStageSession';

type StepParams = {
  readonly step: number;
};

const stepFocus = ({ step }: StepParams): void => {
  const state = useAppStore.getState();
  const tree = selectStageTree({ state });
  if (tree === null || state.currentSessionId === null) {
    return;
  }
  const ids = paneLeavesOf({ tree }).map((leaf) => leaf.id);
  const at = ids.indexOf(state.currentSessionId);
  const next = ids[(at + step + ids.length) % ids.length];
  if (at >= 0 && next !== undefined) {
    focusStageSession({ sessionId: brandId<SessionId>({ value: next }) });
  }
};

export const useStageShortcuts = (): void => {
  useShortcut('stage.focusPrevious', () => stepFocus({ step: -1 }));
  useShortcut('stage.focusNext', () => stepFocus({ step: 1 }));
};
