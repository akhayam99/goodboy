import { useAppStore } from '../../../../../../store';
import { WORKSPACE_ID } from '../../BoardScene';

export const seedBoardOne = (): void => {
  const state = useAppStore.getState();
  useAppStore.setState({
    sessions: state.sessions.slice(0, 1),
    archivedSessions: { [WORKSPACE_ID]: [] },
  });
};
