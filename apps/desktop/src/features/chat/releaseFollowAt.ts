import { RELEASE_FOLLOW_EVENT } from './releaseFollowEvent';

type Params = {
  readonly element: Element | null | undefined;
};

export const releaseFollowAt = ({ element }: Params): void => {
  element?.dispatchEvent(new Event(RELEASE_FOLLOW_EVENT, { bubbles: true }));
};
