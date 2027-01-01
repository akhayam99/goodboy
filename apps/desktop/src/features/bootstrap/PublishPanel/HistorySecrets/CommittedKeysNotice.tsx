import type { HistorySecret } from '../../../../shared/lib/folderPublish/publishPlan';
import { KeysNotice } from './KeysNotice';

type Props = {
  readonly secrets: ReadonlyArray<HistorySecret>;
};

const WAY_ON =
  'To publish without the earlier commits, copy your files to a new folder and add it as a project.';

export const CommittedKeysNotice = ({ secrets }: Props) => {
  const isOne = secrets.length === 1;
  return (
    <KeysNotice
      secrets={secrets}
      title={
        isOne
          ? '1 file in earlier commits holds a key'
          : `${secrets.length} files in earlier commits hold keys`
      }
      body={`${isOne ? 'It' : 'They'} can't go online. ${WAY_ON}`}
    />
  );
};
