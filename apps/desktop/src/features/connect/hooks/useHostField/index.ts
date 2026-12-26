import { useState } from 'react';
import { normalizeHostUrl } from '../../../integrations/shared/normalizeHostUrl';
import { tokenShapeOf } from '../../tokenShapeOf';

type Params = {
  readonly initial: string;
};

type ParseParams = {
  readonly text: string;
};

export type HostField = {
  readonly text: string;
  readonly host: string | null;
  readonly isSettled: boolean;
  readonly type: (text: string) => void;
  readonly settle: () => void;
  readonly fill: (params: ParseParams) => void;
};

const addressOf = ({ text }: ParseParams): string | null => {
  if (tokenShapeOf({ secret: text.trim() }) !== null) {
    return null;
  }
  const host = normalizeHostUrl({ input: text, fallback: '' });
  return host === '' ? null : host;
};

export const useHostField = ({ initial }: Params): HostField => {
  const [text, setText] = useState(initial);
  const [settled, setSettled] = useState(initial);
  const host = addressOf({ text });
  return {
    text,
    host,
    isSettled: host !== null && settled === text,
    type: setText,
    settle: () => setSettled(text),
    fill: ({ text: next }) => {
      setText(next);
      setSettled(next);
    },
  };
};
