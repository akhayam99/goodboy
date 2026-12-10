import { useEffect } from 'react';

type Params = {
  readonly text: string;
};

const FIELD_LABEL = 'Figma frame link';
const SUBMIT_LABEL = 'Link design';
const POLL_MS = 400;

export const useFillFigmaField = ({ text }: Params): void => {
  useEffect(() => {
    let isFilled = false;
    const interval = window.setInterval(() => {
      const field = window.document.querySelector<HTMLInputElement>(
        `input[aria-label="${FIELD_LABEL}"]`,
      );
      if (field === null) {
        return;
      }
      if (!isFilled) {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
        setter?.call(field, text);
        field.dispatchEvent(new Event('input', { bubbles: true }));
        isFilled = true;
        return;
      }
      const submit = [...window.document.querySelectorAll('button')].find(
        (button) => button.textContent?.trim() === SUBMIT_LABEL,
      );
      if (submit instanceof HTMLButtonElement && !submit.disabled) {
        submit.click();
        window.clearInterval(interval);
      }
    }, POLL_MS);
    return () => window.clearInterval(interval);
  }, [text]);
};
