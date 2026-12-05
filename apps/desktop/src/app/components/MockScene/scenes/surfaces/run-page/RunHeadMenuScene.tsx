import { useEffect } from 'react';
import { LEVEL_TITLE } from '../../../../../../features/auto/level/levelCopy';
import { RunPageScene } from './RunPageScene';

type Props = {
  readonly theme: 'dark' | 'light';
};

const TRY_EVERY_MS = 100;

export const RunHeadMenuScene = ({ theme }: Props) => {
  useEffect(() => {
    const timer = setInterval(() => {
      const fact = document.querySelector<HTMLButtonElement>(
        `button[aria-label^="${LEVEL_TITLE} level"]`,
      );
      if (fact === null || fact.disabled) {
        return;
      }
      clearInterval(timer);
      fact.click();
    }, TRY_EVERY_MS);
    return () => clearInterval(timer);
  }, [theme]);
  return <RunPageScene state="working" theme={theme} isLead />;
};
