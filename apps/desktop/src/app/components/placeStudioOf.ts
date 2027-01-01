import type { StudioPlace } from '../../store';
import type { PlaceStudioKind } from './placeStudioKind';

type Params = {
  readonly studio: StudioPlace | null;
};

export const placeStudioOf = ({ studio }: Params): PlaceStudioKind | null => {
  if (studio === null) {
    return null;
  }
  const isPlace =
    studio.kind === 'inbox' ||
    studio.kind === 'chat' ||
    studio.kind === 'mail' ||
    studio.kind === 'team' ||
    studio.kind === 'calendar';
  return isPlace ? studio : null;
};
