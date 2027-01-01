import type { StudioPlace } from '../navigation/studio';
import type { StagePlaceId } from './stagePlaceIds';

type Params = {
  readonly placeId: StagePlaceId;
};

export const defaultStageStudioOf = ({ placeId }: Params): StudioPlace | null => {
  switch (placeId) {
    case '@board':
      return null;
    case '@mail':
      return { kind: 'mail' };
    case '@team':
      return { kind: 'team' };
    default: {
      const unreachable: never = placeId;
      return unreachable;
    }
  }
};
