import { LEAD_EDIT_MAX_LINES } from './leadEditBoundsOf';
import { storedResultOf } from './result';

export const SMALL_CHANGE_MAX_FILES = 2;
export const SMALL_CHANGE_MAX_LINES = LEAD_EDIT_MAX_LINES;

type SmallChangeParams = {
  readonly result: unknown;
};

export const isSmallChange = ({ result }: SmallChangeParams): boolean => {
  const stored = storedResultOf({ value: result });
  if (stored === null) {
    return false;
  }
  const { verified } = stored;
  if (verified.publish !== undefined || verified.remote?.status === 'moved') {
    return false;
  }
  if (verified.setAside !== undefined) {
    return false;
  }
  if (verified.checks.some((check) => check.status !== 'pass')) {
    return false;
  }
  const checksRun = verified.checksRun;
  if (
    checksRun !== undefined &&
    (checksRun.verdict === 'red' ||
      (checksRun.verdict === 'not_checked' && checksRun.reason !== 'none_ticked'))
  ) {
    return false;
  }
  if (verified.changedFiles.some((file) => file.ownership === 'unattributed')) {
    return false;
  }
  const files = verified.changedFiles.filter((file) => file.ownership === 'attempt').length;
  const lines = verified.changedLines;
  if (typeof lines !== 'number') {
    return false;
  }
  return (
    files > 0 && files <= SMALL_CHANGE_MAX_FILES && lines > 0 && lines <= SMALL_CHANGE_MAX_LINES
  );
};
