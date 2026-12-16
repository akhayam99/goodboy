const BRANCH_MAX_CHARS = 255;
const BRANCH_CHARS_RE = /^[A-Za-z0-9._/-]+$/;
const LOCK_SUFFIX = '.lock';

type NameParams = {
  readonly name: string;
};

type SegmentParams = {
  readonly segment: string;
};

const isRefusedSegment = ({ segment }: SegmentParams): boolean =>
  segment === '' ||
  segment.startsWith('.') ||
  segment.endsWith(LOCK_SUFFIX) ||
  segment.includes('..');

export const isHostBranchName = ({ name }: NameParams): boolean =>
  name.length > 0 &&
  name.length <= BRANCH_MAX_CHARS &&
  BRANCH_CHARS_RE.test(name) &&
  !name.startsWith('-') &&
  !name.endsWith('.') &&
  !name.split('/').some((segment) => isRefusedSegment({ segment }));
