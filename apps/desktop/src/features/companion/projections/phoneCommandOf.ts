import { isFilePathTool, toolClassOf } from '@goodboy/core/permissions';
import { hasUnseenCharacters } from '../../permissions/commandText/hasUnseenCharacters';
import { ownPathsOf } from './ownPathsOf';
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

type Params = InputParams & {
  readonly toolName: string;
  readonly folder: string | null;
};

const sentTextOf = ({ toolName, input, folder }: Params): string => {
  const text = requestTextOf({ input });
  return toolName === 'Bash' && folder !== null ? ownPathsOf({ command: text, folder }) : text;
};

export const phoneCommandOf = ({ toolName, input, folder }: Params): string =>
  safeTextOf({ text: sentTextOf({ toolName, input, folder }), max: MAX });

export const isShownWholeOnPhone = ({ toolName, input, folder }: Params): boolean => {
  const text = sentTextOf({ toolName, input, folder });
  if (hasUnseenCharacters({ text }) || text.length > MAX) {
    return false;
  }
  const isNamedByFile = isFilePathTool({ toolName }) || toolClassOf({ toolName }) === 'read';
  return isNamedByFile || phoneCommandOf({ toolName, input, folder }) === text;
};
