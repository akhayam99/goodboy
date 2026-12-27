import { formatAge } from '../../../../shared/utils/time/formatAge';

type Params = {
  readonly isChecking: boolean;
  readonly checkedAt: number | undefined;
};

export const repoCheckLineOf = ({ isChecking, checkedAt }: Params): string => {
  if (isChecking) {
    return 'Checking origin…';
  }
  if (checkedAt === undefined) {
    return 'Not checked yet';
  }
  return `Checked ${formatAge({ from: checkedAt, now: Date.now() })}`;
};
