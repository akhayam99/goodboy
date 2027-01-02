import type { ReactNode } from 'react';
import { useAppStore } from '../../../../store';
import { stagePlaceOfStudio } from '../../../../store/slices/shellStage/stagePlaceOfStudio';
import { SceneMainRegion } from './surfaces/stage-split/SceneMainRegion';

type Props = {
  readonly children: ReactNode;
};

export const SceneMain = ({ children }: Props) => {
  const isPlaceOnTop = useAppStore(
    (state) => stagePlaceOfStudio({ kind: state.appStudio?.kind ?? null }) !== null,
  );
  return isPlaceOnTop ? <SceneMainRegion /> : children;
};
