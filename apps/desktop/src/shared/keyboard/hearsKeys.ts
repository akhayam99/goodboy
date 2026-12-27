import type { AppStore } from '../../store/store';
import { keyOwnerOf } from './keyOwnerOf';
import { topOverlayOf } from './topOverlayOf';

type Params = {
  readonly state: AppStore;
  readonly element: Element;
};

export const hearsKeys = ({ state, element }: Params): boolean => {
  switch (keyOwnerOf({ state })) {
    case 'overlay':
      return topOverlayOf({})?.contains(element) ?? false;
    case 'fido':
      return false;
    case 'card':
      return element.closest('[inert]') === null;
  }
};
