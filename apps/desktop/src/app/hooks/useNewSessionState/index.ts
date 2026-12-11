import { useAppStore } from '../../../store';
import { selectSessionDraft } from '../../../store/slices/sessionDraft/selectSessionDraft';
import { hasSessionDraftContent } from '../../../store/slices/sessionDraft/hasSessionDraftContent';
import { railPlaceOf } from '../../../shared/navigation/railPlaceOf';
import { useColumnPlace } from '../useColumnPlace';

const LABEL = 'New session';

export type NewSessionState = {
  readonly label: string;
  readonly isDraftWaiting: boolean;
  readonly name: string;
};

export const useNewSessionState = (): NewSessionState => {
  const columnPlace = useColumnPlace();
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const hasDraft = useAppStore((state) =>
    workspaceId === null
      ? false
      : hasSessionDraftContent({ draft: selectSessionDraft({ state, workspaceId }) }),
  );
  const isDraftWaiting = hasDraft && railPlaceOf({ place: columnPlace }) !== 'new';
  return {
    label: LABEL,
    isDraftWaiting,
    name: isDraftWaiting ? `${LABEL}, draft in progress` : LABEL,
  };
};
