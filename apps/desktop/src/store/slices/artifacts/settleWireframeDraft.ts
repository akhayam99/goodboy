import type { ArtifactId } from '@goodboy/types';
import type { SetFn } from './types';

type Deps = {
  readonly set: SetFn;
};

type Params = {
  readonly artifactId: ArtifactId;
};

export const settleWireframeDraft = ({ set }: Deps) => {
  return ({ artifactId }: Params): void =>
    set((state) => {
      const { [artifactId]: _settled, ...rest } = state.wireframeDrafts;
      return { wireframeDrafts: rest };
    });
};
