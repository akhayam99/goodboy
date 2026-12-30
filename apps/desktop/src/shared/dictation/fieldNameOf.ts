import { textControlOf } from './textControlOf';

type Params = {
  readonly element: HTMLElement;
};

type TextParams = {
  readonly text: string | null | undefined;
};

const tidy = ({ text }: TextParams): string => (text ?? '').replace(/\s+/gu, ' ').trim();

const labelledBy = ({ element }: Params): string =>
  (element.getAttribute('aria-labelledby') ?? '')
    .split(/\s+/u)
    .filter((id) => id !== '')
    .map((id) => tidy({ text: document.getElementById(id)?.textContent }))
    .join(' ');

const labelTextOf = ({ element }: Params): string =>
  [...(textControlOf({ element })?.labels ?? [])]
    .map((label) => tidy({ text: label.textContent }))
    .join(' ');

export const fieldNameOf = ({ element }: Params): string => {
  const names = [
    labelledBy({ element }),
    element.getAttribute('aria-label'),
    labelTextOf({ element }),
    element.getAttribute('title'),
    element.getAttribute('placeholder'),
  ];
  return names.map((text) => tidy({ text })).find((text) => text !== '') ?? '';
};
