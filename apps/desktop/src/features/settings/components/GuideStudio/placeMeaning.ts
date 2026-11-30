import {
  DESTINATIONS,
  HELP_PLACE,
  type RailPlaceId,
} from '../../../../shared/navigation/destinations';

type Params = {
  readonly id: RailPlaceId;
};

export const placeMeaning = ({ id }: Params): string => {
  if (id === 'help') {
    return HELP_PLACE.meaning;
  }
  const meaning = DESTINATIONS.find((destination) => destination.id === id)?.meaning;
  if (meaning === undefined) {
    throw new Error(`the place ${id} has no meaning`);
  }
  return meaning;
};
