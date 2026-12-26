import type { FileDiffStatus } from '@goodboy/types';
import { Delta } from './components/ChangeTree/Delta';
import { FileStatusMark } from './components/FileStatusMark';

type LineCounts = {
  readonly additions: number;
  readonly deletions: number;
};

type Props = {
  readonly status: FileDiffStatus;
  readonly counts: LineCounts | null;
};

export const FileChangeFacts = ({ status, counts }: Props) => (
  <>
    {counts === null ? null : <Delta additions={counts.additions} deletions={counts.deletions} />}
    <FileStatusMark status={status} />
  </>
);
