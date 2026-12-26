import type { MailMacState } from '@goodboy/types';
import { useEffect, useState } from 'react';
import { currentPlatform } from '../../../../shared/platform';
import { mailCommands } from '../../mailCommands';

export type MailMacWay = MailMacState | 'reading' | 'unread';

type ShowParams = { readonly next: MailMacWay };

export const useMailMacWay = () => {
  const isMac = currentPlatform() === 'darwin';
  const [way, setWay] = useState<MailMacWay>(isMac ? 'reading' : 'unsupported');
  const [tries, setTries] = useState(0);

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
      () => show({ next: 'unread' }),
    );
    return () => {
      isLive = false;
    };
  }, [isMac, tries]);

  const readAgain = (): void => {
    setWay('reading');
    setTries((count) => count + 1);
  };

  return { way, readAgain };
};
