import { clippedTextOf, isRecord } from '@goodboy/types/helpers';

const FILE_CHARS = 500;
const MESSAGE_CHARS = 200;
const MOUNT_CHARS = 1_000;
const TEXT_CHARS = 2_000;
const MAX_PARTS = 20;

export const AUTO_EDIT_SHAPE =
  '{"action":"edit","mount":"<mount id>","message":"<commit subject>","edits":[{"file":"<path>","old":"<exact text>","new":"<replacement>"}]}';

export type LeadEditPart = Readonly<{
  file: string;
  oldText: string;
  newText: string;
}>;

export type LeadEditSpec = Readonly<{
  mount: string | null;
  message: string;
  edits: ReadonlyArray<LeadEditPart>;
}>;

export type LeadEditSpecOutcome =
  Readonly<{ kind: 'ok'; spec: LeadEditSpec }> | Readonly<{ kind: 'invalid'; reason: string }>;

type ParseParams = {
  readonly fields: Readonly<Record<string, unknown>>;
};

type PartParams = {
  readonly raw: unknown;
};

const editPartOf = ({ raw }: PartParams): LeadEditPart | null => {
  if (!isRecord(raw)) {
    return null;
  }
  const file = clippedTextOf({ value: raw['file'], max: FILE_CHARS });
  const oldText = raw['old'];
  const newText = raw['new'];
  if (
    file === null ||
    typeof oldText !== 'string' ||
    oldText === '' ||
    typeof newText !== 'string' ||
    oldText.length > TEXT_CHARS ||
    newText.length > TEXT_CHARS
  ) {
    return null;
  }
  return { file, oldText, newText };
};

export const parseLeadEditSpec = ({ fields }: ParseParams): LeadEditSpecOutcome => {
  const message = clippedTextOf({ value: fields['message'], max: MESSAGE_CHARS });
  if (message === null || message.includes('\n')) {
    return {
      kind: 'invalid',
      reason: `write an edit block as ${AUTO_EDIT_SHAPE}, with a one line "message"`,
    };
  }
  const rawParts = fields['edits'];
  if (!Array.isArray(rawParts) || rawParts.length === 0 || rawParts.length > MAX_PARTS) {
    return {
      kind: 'invalid',
      reason: `an edit block needs 1 to ${MAX_PARTS} "edits": ${AUTO_EDIT_SHAPE}`,
    };
  }
  const parts: ReadonlyArray<unknown> = rawParts;
  const edits: LeadEditPart[] = [];
  for (const raw of parts) {
    const part = editPartOf({ raw });
    if (part === null) {
      return {
        kind: 'invalid',
        reason: 'every edit needs a "file", the exact "old" text (not empty) and the "new" text',
      };
    }
    edits.push(part);
  }
  return {
    kind: 'ok',
    spec: { mount: clippedTextOf({ value: fields['mount'], max: MOUNT_CHARS }), message, edits },
  };
};
