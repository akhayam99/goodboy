import { isRecord } from '@goodboy/types/helpers';
import { escapeControlCharsInStrings } from '../providers/shared/escapeControlCharsInStrings';
import { AUTO_BLOCK_OPEN, parseAutoBlock } from './autoBlock';
import { trailingBareBlockOf } from './trailingBareBlockOf';

type Params = {
  readonly raw: string;
  readonly shown: string;
};

type JsonParams = {
  readonly json: string;
};

const isLeadReply = ({ json }: JsonParams): boolean => {
  if (parseAutoBlock({ text: json }).kind === 'block') {
    return true;
  }
  const value: unknown = JSON.parse(escapeControlCharsInStrings({ value: json }));
  return isRecord(value) && (Array.isArray(value['steps']) || Array.isArray(value['children']));
};

export const withoutBareBlockOf = ({ raw, shown }: Params): string => {
  const block = raw.includes(AUTO_BLOCK_OPEN) ? null : trailingBareBlockOf({ text: shown });
  if (block === null || (block.json !== null && !isLeadReply({ json: block.json }))) {
    return shown;
  }
  return shown.slice(0, block.start).trim();
};
