import { IMPORT_ID_PREFIX } from '@goodboy/types/session-import';

type Params = {
  readonly runId: string | undefined;
};

export const isImportedRunId = ({ runId }: Params): boolean =>
  runId?.startsWith(IMPORT_ID_PREFIX) === true;
