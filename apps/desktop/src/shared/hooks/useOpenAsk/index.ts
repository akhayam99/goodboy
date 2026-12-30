import { useEffect, useRef } from 'react';
import { openAsks, type OpenAsk } from '../../dock/openAsks';

type Params = OpenAsk;

export const useOpenAsk = ({ key, press }: Params): void => {
  const latest = useRef(press);
  latest.current = press;

  useEffect(
    () => openAsks.show({ ask: { key, press: ({ question }) => latest.current({ question }) } }),
    [key],
  );
};
