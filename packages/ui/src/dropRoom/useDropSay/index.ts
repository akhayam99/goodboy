import { useEffect, useRef } from 'react';
import { dropLiveStore } from '../dropLiveStore';

type Params = {
  readonly text: string | null;
};

export const useDropSay = ({ text }: Params): void => {
  const saidRef = useRef<string | null>(null);
  useEffect(() => {
    if (text !== null && text !== '') {
      dropLiveStore.say({ text });
      saidRef.current = text;
      return;
    }
    if (saidRef.current !== null && dropLiveStore.get() === saidRef.current) {
      dropLiveStore.say({ text: '' });
    }
    saidRef.current = null;
  }, [text]);
};
