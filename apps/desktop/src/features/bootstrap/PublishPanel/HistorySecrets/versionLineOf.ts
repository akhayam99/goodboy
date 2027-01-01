import type { SecretVersion } from '../../../../shared/lib/folderPublish/publishPlan';
import { formatDate } from '../../../../shared/utils/time/formatDate';

type Params = {
  readonly version: SecretVersion;
};

const SHORT_SHA = 7;
const MS_PER_SECOND = 1000;

export const versionLineOf = ({ version }: Params): string => {
  const { commit, date, title } = version;
  if (commit === null) {
    return 'Not in a commit yet';
  }
  const day = date === null ? '' : formatDate({ at: date * MS_PER_SECOND });
  return [commit.slice(0, SHORT_SHA), day, title ?? ''].filter((part) => part !== '').join(', ');
};
