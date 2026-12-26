import type { MailMacState } from '@goodboy/types';
import { useEffect, useState } from 'react';
import { currentPlatform } from '../../../../shared/platform';
import { mailCommands } from '../../mailCommands';

type ShowParams = { readonly next: MailMacState };

export const useMailMacWay = (): MailMacState | 'reading' => {
  const isMac = currentPlatform() === 'darwin';
  const [way, setWay] = useState<MailMacState | 'reading'>(isMac ? 'reading' : 'unsupported');

  useEffect(() => {
    if (!isMac) {
      return;
    }
    let isLive = true;
    const show = ({ next }: ShowParams): void => {
      if (isLive) {
        setWay(next);
      }
    };
    void mailCommands.macState().then(
      (next) => show({ next }),
      () => show({ next: 'unasked' }),
    );
    return () => {
      isLive = false;
    };
  }, [isMac]);

  return way;
};
