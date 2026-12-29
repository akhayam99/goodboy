import { Button, ICON_SIZE } from '@goodboy/ui';
import { FolderOpen } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../../store';
import { OPEN_FAILED } from '../../../../../store/slices/notifications/errorRecovery';
import { revealInFileManager } from '../../../../../shared/lib/reveal';
import { revealLabelOf } from '../../../../../shared/utils/revealLabelOf';

type Props = {
  readonly path: string;
};

export const ShowCleanedCopy = ({ path }: Props) => {
  const reportError = useAppStore((state) => state.reportError);
  const show = () =>
    void revealInFileManager({ path }).catch((error: unknown) =>
      reportError({ recovery: OPEN_FAILED, title: "Couldn't show the folder", error }),
    );
  return (
    <Button variant="ghost" size="sm" onClick={show}>
      <FolderOpen size={ICON_SIZE.row} aria-hidden />
      {revealLabelOf()}
    </Button>
  );
};
