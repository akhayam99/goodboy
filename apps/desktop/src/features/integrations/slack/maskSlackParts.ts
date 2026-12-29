import { slackCodeTextOf } from './slackCodeTextOf';
import { slackEntityOf, type SlackEntity, type SlackEntityNames } from './slackEntityOf';

type CodeParams = {
  readonly code: string;
};

type EntityParams = {
  readonly entity: SlackEntity;
};

type Params = SlackEntityNames & {
  readonly text: string;
  readonly codeOf: (params: CodeParams) => string;
  readonly entityOf: (params: EntityParams) => string;
};

type RestoreParams = {
  readonly text: string;
};

type MaskedParts = {
  readonly text: string;
  readonly restore: (params: RestoreParams) => string;
};

const PART_PATTERN = /`([^`\n]+)`|<([^<>\n]+)>/g;
const MASK_PATTERN = /\u0000(\d+)\u0000/g;

export const maskSlackParts = ({ text, codeOf, entityOf, ...names }: Params): MaskedParts => {
  const parts: string[] = [];
  const masked = text.replace(
    PART_PATTERN,
    (_whole: string, code: string | undefined, body: string | undefined) => {
      parts.push(
        code === undefined
          ? entityOf({ entity: slackEntityOf({ body: body ?? '', ...names }) })
          : codeOf({ code: slackCodeTextOf({ code, ...names }) }),
      );
      return `\u0000${parts.length - 1}\u0000`;
    },
  );
  return {
    text: masked,
    restore: ({ text: finished }) =>
      finished.replace(MASK_PATTERN, (_whole: string, index: string) => parts[Number(index)] ?? ''),
  };
};
