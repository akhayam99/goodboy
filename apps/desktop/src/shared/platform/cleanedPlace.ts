import { isOffered } from './isOffered';

type Params = {
  readonly at: 'start' | 'middle';
};

export const cleanedPlace = ({ at }: Params): string => {
  if (!isOffered({ thing: 'trash' })) {
    return "Goodboy's folder";
  }
  return at === 'start' ? 'The Trash' : 'the Trash';
};
