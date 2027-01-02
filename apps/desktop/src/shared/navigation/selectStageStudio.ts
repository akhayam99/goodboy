import type { AppState } from '../../store/types';
import type { StudioPlace } from '../../store/slices/navigation/studio';
import { defaultStageStudioOf } from '../../store/slices/shellStage/defaultStageStudioOf';
import type { StagePlaceId } from '../../store/slices/shellStage/stagePlaceIds';
import { stagePlaceOfStudio } from '../../store/slices/shellStage/stagePlaceOfStudio';

type Params = {
  readonly state: Pick<AppState, 'appStudio' | 'shellStageStudios'>;
  readonly placeId: StagePlaceId;
};

export const selectStageStudio = ({ state, placeId }: Params): StudioPlace | null =>
  stagePlaceOfStudio({ kind: state.appStudio?.kind ?? null }) === placeId
    ? state.appStudio
    : (state.shellStageStudios[placeId] ?? defaultStageStudioOf({ placeId }));
