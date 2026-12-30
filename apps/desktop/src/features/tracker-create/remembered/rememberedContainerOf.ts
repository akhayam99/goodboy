import type { RememberedContainer, TaskSource } from '../trackerCreateTypes';
import { remembered } from './remembered';
import { spotKeyOf } from './spotKeyOf';

type Params = {
  readonly source: Pick<TaskSource, 'kind' | 'workspaceId' | 'permalink'>;
};

export const rememberedContainerOf = ({ source }: Params): RememberedContainer | null =>
  remembered.get(spotKeyOf({ source })) ?? null;
