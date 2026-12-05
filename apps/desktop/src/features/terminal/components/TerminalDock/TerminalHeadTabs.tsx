import { useAppStore } from '../../../../store';
import { TerminalHeadTabsList } from './TerminalHeadTabsList';

type Props = {
  readonly isShown: boolean;
  readonly handleKey: string | undefined;
  readonly onShow: () => void;
};

export const TerminalHeadTabs = ({ isShown, handleKey, onShow }: Props) => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  if (workspaceId === null) {
    return null;
  }
  return (
    <TerminalHeadTabsList
      workspaceId={workspaceId}
      isShown={isShown}
      handleKey={handleKey}
      onShow={onShow}
    />
  );
};
