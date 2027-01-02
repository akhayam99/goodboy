import { useEffect, useEffectEvent, useRef } from 'react';
import { useAppStore } from '../../../store';
import { stagePlaceOfStudio } from '../../../store/slices/shellStage/stagePlaceOfStudio';
import { viewBackOf } from '../../../store/slices/shellStage/viewBackOf';
import { focusStageView } from '../../../shared/navigation/focusStageView';
import { stageViewKeyOf } from '../../../shared/navigation/stageViewKeyOf';

export const useStageUndone = (): void => {
  const undone = useAppStore((state) => state.shellStageUndone);
  const currentId = useAppStore((state) =>
    state.appStudio === null || stagePlaceOfStudio({ kind: state.appStudio.kind }) !== null
      ? stageViewKeyOf({ state })
      : null,
  );
  const handledRef = useRef(undone);
  const openBack = useEffectEvent(() => {
    const id = undone === null ? null : viewBackOf({ currentId, ...undone });
    if (id !== null) {
      focusStageView({ id });
    }
  });
  useEffect(() => {
    if (handledRef.current !== undone) {
      handledRef.current = undone;
      openBack();
    }
  }, [undone]);
};
