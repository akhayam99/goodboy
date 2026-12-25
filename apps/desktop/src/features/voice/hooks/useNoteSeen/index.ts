import { useEffect } from 'react';
import { markNoteSeen } from '../../listening/markNoteSeen';

type Params = {
  readonly text: string | null;
};

export const useNoteSeen = ({ text }: Params): void => {
  useEffect(() => {
    if (text !== null) {
      markNoteSeen({ text });
    }
  }, [text]);
};
