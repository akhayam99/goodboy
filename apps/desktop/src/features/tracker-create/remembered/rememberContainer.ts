import type { RememberedContainer, TaskSource } from '../trackerCreateTypes';
import { remembered } from './remembered';
import { spotKeyOf } from './spotKeyOf';

type Params = {
  readonly source: Pick<TaskSource, 'kind' | 'workspaceId' | 'permalink'>;
  readonly container: RememberedContainer;
};

export const rememberContainer = ({ source, container }: Params): void => {
  remembered.set(spotKeyOf({ source }), container);
};
