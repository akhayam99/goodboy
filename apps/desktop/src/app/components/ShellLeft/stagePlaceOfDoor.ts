import type { ColumnDoorId } from '../../../shared/navigation/columnPlace';
import type { StagePlaceId } from '../../../store/slices/shellStage/stagePlaceIds';

type Params = {
  readonly id: ColumnDoorId;
};

const PLACES: Partial<Record<ColumnDoorId, StagePlaceId>> = {
  board: '@board',
  mail: '@mail',
  team: '@team',
};

export const stagePlaceOfDoor = ({ id }: Params): StagePlaceId | null => PLACES[id] ?? null;
