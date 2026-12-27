import { appScrollIntoView } from '@goodboy/ui';
import { releaseFollowAt } from './releaseFollowAt';

type Params = {
  readonly element: Element | null | undefined;
};

export const jumpToChatRow = ({ element }: Params): void => {
  releaseFollowAt({ element });
  appScrollIntoView({ element, behavior: 'smooth', block: 'center' });
};
