import { useAppStore } from '../../../../../../store';
import { WORKSPACE_ID } from '../../BoardScene';

export const seedBoardNone = (): void => {
  useAppStore.setState({ sessions: [], archivedSessions: { [WORKSPACE_ID]: [] } });
};
