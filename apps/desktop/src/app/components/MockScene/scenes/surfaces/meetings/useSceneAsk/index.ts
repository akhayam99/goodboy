import { useEffect } from 'react';

type Params = {
  readonly isReady: boolean;
  readonly isOn: boolean;
  readonly question: string;
};

const TYPE_MS = 400;
const SUBMIT_MS = 900;

export const useSceneAsk = ({ isReady, isOn, question }: Params): void => {
  useEffect(() => {
    if (!isReady || !isOn) {
      return;
    }
    const typing = window.setTimeout(() => {
      const field = document.querySelector<HTMLTextAreaElement>('[data-meeting-ask] textarea');
      const setValue = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value',
      )?.set;
      if (field === null || setValue === undefined) {
        return;
      }
      setValue.call(field, question);
      field.dispatchEvent(new window.Event('input', { bubbles: true }));
    }, TYPE_MS);
    const submitting = window.setTimeout(() => {
      const button = [
        ...document.querySelectorAll<HTMLButtonElement>('[data-meeting-ask] button'),
      ].find((candidate) => candidate.textContent?.trim() === 'Ask');
      button?.click();
    }, SUBMIT_MS);
    return () => {
      window.clearTimeout(typing);
      window.clearTimeout(submitting);
    };
  }, [isReady, isOn, question]);
};
