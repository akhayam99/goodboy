import { requestedCallOf } from './requestedCallOf';

const SUBJECT_LIMIT = 80;

type Params = {
  readonly toolName: string;
  readonly input: unknown;
};

type ClipParams = {
  readonly text: string;
};

const clipped = ({ text }: ClipParams): string =>
  text.length > SUBJECT_LIMIT ? `${text.slice(0, SUBJECT_LIMIT - 1)}…` : text;

export const permissionSubjectOf = ({ toolName, input }: Params): string | null => {
  const call = requestedCallOf({ toolName, input });
  return call === null ? null : clipped({ text: call });
};
