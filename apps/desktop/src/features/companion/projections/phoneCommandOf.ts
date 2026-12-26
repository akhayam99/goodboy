import { isFilePathTool, toolClassOf } from '@goodboy/core/permissions';
import { hasUnseenCharacters } from '../../permissions/commandText/hasUnseenCharacters';
import { safeTextOf } from './safeTextOf';

const MAX = 400;

type InputParams = {
  readonly input: unknown;
};

const requestTextOf = ({ input }: InputParams): string => {
  if (typeof input === 'object' && input !== null) {
    const record: Record<string, unknown> = { ...input };
    for (const key of ['command', 'file_path', 'path', 'url', 'pattern']) {
      const value = record[key];
      if (typeof value === 'string' && value.length > 0) {
        return value;
      }
    }
  }
  return JSON.stringify(input) ?? '';
};

export const phoneCommandOf = ({ input }: InputParams): string =>
  safeTextOf({ text: requestTextOf({ input }), max: MAX });

type ToolParams = InputParams & {
  readonly toolName: string;
};

export const isShownWholeOnPhone = ({ toolName, input }: ToolParams): boolean => {
  const text = requestTextOf({ input });
  if (hasUnseenCharacters({ text }) || text.length > MAX) {
    return false;
  }
  const isNamedByFile = isFilePathTool({ toolName }) || toolClassOf({ toolName }) === 'read';
  return isNamedByFile || phoneCommandOf({ input }) === text;
};
