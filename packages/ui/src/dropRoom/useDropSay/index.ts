import { useEffect } from 'react';
import { dropLiveStore } from '../dropLiveStore';

type Params = {
  readonly text: string | null;
};

export const useDropSay = ({ text }: Params): void => {
  useEffect(() => {
    if (text !== null && text !== '') {
      dropLiveStore.say({ text });
    }
  }, [text]);
};
