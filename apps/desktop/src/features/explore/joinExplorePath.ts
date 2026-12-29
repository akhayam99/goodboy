import { childPathOf } from '../../shared/utils/nativePath/childPathOf';

type Params = {
  readonly root: string;
  readonly relPath: string;
};

export const joinExplorePath = ({ root, relPath }: Params): string =>
  relPath === '' ? root : childPathOf({ folder: root, relPath });
