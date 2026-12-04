import { baseNameOf } from '@goodboy/types/helpers';
import { DEPENDENCY_FILES, PROTECTED_FILE_PATTERNS, isPathInPattern } from './launchGuard';
import type { LeadEditPart } from './leadEditSpec';

export const LEAD_EDIT_MAX_FILES = 3;
export const LEAD_EDIT_MAX_LINES = 30;

export type LeadEditRefusalCode = 'edit_too_big' | 'edit_refused';

export type LeadEditBounds =
  | Readonly<{ kind: 'ok'; files: ReadonlyArray<string>; lines: number }>
  | Readonly<{ kind: 'refused'; code: LeadEditRefusalCode; text: string }>;

type BoundsParams = {
  readonly edits: ReadonlyArray<LeadEditPart>;
};

type PathParams = {
  readonly path: string;
};

type TextParams = {
  readonly text: string;
};

const HAND_OVER = 'Nothing was written. Hand the change to one light implementer.';

export const isSafeEditPath = ({ path }: PathParams): boolean => {
  if (path === '' || path.startsWith('/') || path.includes('\\') || /^[A-Za-z]:/.test(path)) {
    return false;
  }
  const segments = path.split('/');
  return segments.every(
    (segment) => segment !== '' && segment !== '..' && segment !== '.' && segment !== '.git',
  );
};

const editLineCountOf = ({ text }: TextParams): number =>
  text === '' ? 0 : text.split('\n').length;

type RefusedParams = Readonly<{ code: LeadEditRefusalCode; text: string }>;

const boundsRefusalOf = ({ code, text }: RefusedParams): LeadEditBounds => ({
  kind: 'refused',
  code,
  text,
});

export const leadEditBoundsOf = ({ edits }: BoundsParams): LeadEditBounds => {
  const files = [...new Set(edits.map((part) => part.file))];
  if (files.length > LEAD_EDIT_MAX_FILES) {
    return boundsRefusalOf({
      code: 'edit_too_big',
      text: `That edit touches ${files.length} files and you change at most ${LEAD_EDIT_MAX_FILES} yourself. ${HAND_OVER}`,
    });
  }
  const lines = edits.reduce(
    (total, part) =>
      total +
      Math.max(editLineCountOf({ text: part.oldText }), editLineCountOf({ text: part.newText })),
    0,
  );
  if (lines > LEAD_EDIT_MAX_LINES) {
    return boundsRefusalOf({
      code: 'edit_too_big',
      text: `That edit changes ${lines} lines and you change at most ${LEAD_EDIT_MAX_LINES} yourself. ${HAND_OVER}`,
    });
  }
  const unsafe = files.find((path) => !isSafeEditPath({ path }));
  if (unsafe !== undefined) {
    return boundsRefusalOf({
      code: 'edit_refused',
      text: `${unsafe} is not a file inside the folder. Name it relative to the folder. Nothing was written.`,
    });
  }
  const sealed = files.find(
    (path) =>
      DEPENDENCY_FILES.includes(baseNameOf({ path })) ||
      PROTECTED_FILE_PATTERNS.some((pattern) => isPathInPattern({ pattern, path })),
  );
  if (sealed !== undefined) {
    return boundsRefusalOf({
      code: 'edit_refused',
      text: `${sealed} is a dependency or protected file, which you never edit yourself. ${HAND_OVER}`,
    });
  }
  if (edits.some((part) => part.oldText === part.newText)) {
    return boundsRefusalOf({
      code: 'edit_refused',
      text: 'An edit changes nothing: "old" and "new" are the same. Nothing was written.',
    });
  }
  return { kind: 'ok', files, lines };
};
