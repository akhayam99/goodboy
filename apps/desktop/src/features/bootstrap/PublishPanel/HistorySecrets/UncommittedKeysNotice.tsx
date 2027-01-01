import { Button } from '@goodboy/ui';
import type { HistorySecret } from '../../../../shared/lib/folderPublish/publishPlan';
import { KeysNotice } from './KeysNotice';

type Props = {
  readonly secrets: ReadonlyArray<HistorySecret>;
  readonly isChecking: boolean;
  readonly onCheck: () => void;
};

export const UncommittedKeysNotice = ({ secrets, isChecking, onCheck }: Props) => {
  const isOne = secrets.length === 1;
  return (
    <KeysNotice
      secrets={secrets}
      title={isOne ? '1 file holds a key' : `${secrets.length} files hold keys`}
      body={
        isOne
          ? "It can't go online. Take the key out of the file, then check again."
          : "They can't go online. Take the keys out of the files, then check again."
      }
      actions={
        <Button type="button" variant="secondary" size="sm" isBusy={isChecking} onClick={onCheck}>
          Check again
        </Button>
      }
    />
  );
};
