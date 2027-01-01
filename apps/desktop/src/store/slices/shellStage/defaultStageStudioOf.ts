import type { StudioPlace } from '../navigation/studio';
import type { StagePlaceId } from './stagePlaceIds';

type Params = {
  readonly placeId: StagePlaceId;
};

const DEFAULTS: Readonly<Record<StagePlaceId, StudioPlace | null>> = {
  '@board': null,
  '@inbox': { kind: 'inbox', focus: null },
  '@chat': { kind: 'chat', chatId: null },
  '@mail': { kind: 'mail' },
  '@team': { kind: 'team' },
  '@calendar': { kind: 'calendar' },
};

export const defaultStageStudioOf = ({ placeId }: Params): StudioPlace | null => DEFAULTS[placeId];
