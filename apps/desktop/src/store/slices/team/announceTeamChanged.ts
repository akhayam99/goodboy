import { announceDataChanged } from '../../../shared/lib/dataChanged';

export const announceTeamChanged = (): void => {
  announceDataChanged({ change: { kind: 'team' } }).catch((error: unknown) =>
    console.warn('telling the other windows failed', error),
  );
};
