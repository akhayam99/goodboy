import { useEffect } from 'react';
import { ActivityRunScene } from '../../ActivityRunScene';
import { seedLinkedWork } from './seedLinkedWork';

export const LinkedWorkScene = () => {
  useEffect(() => {
    const open = () => {
      const more = document.querySelector<HTMLButtonElement>('button[aria-label$=" linked tasks"]');
      if (more === null) {
        return;
      }
      observer.disconnect();
      more.click();
    };
    const observer = new MutationObserver(open);
    observer.observe(document.body, { childList: true, subtree: true });
    open();
    return () => observer.disconnect();
  }, []);
  return <ActivityRunScene seedRuns={() => seedLinkedWork({})} isPageFollowed />;
};
