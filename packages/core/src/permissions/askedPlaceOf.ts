import { isOnSlashedDrive } from './isOnSlashedDrive';
import { rulePathOf } from './rulePathOf';

type Params = {
  readonly path: string;
  readonly isWindows: boolean;
};

export const askedPlaceOf = ({ path, isWindows }: Params): string | null => {
  const hasNoDrive = isWindows && path.startsWith('/') && !isOnSlashedDrive({ path });
  return hasNoDrive ? null : rulePathOf({ path, isWindows });
};
