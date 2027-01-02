import { PANE_PLACE_MARK } from './panePlaceMark';

type Params = {
  readonly id: string;
};

export const paneIsPlaceId = ({ id }: Params): boolean => id.startsWith(PANE_PLACE_MARK);
