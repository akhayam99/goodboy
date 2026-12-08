import { within } from '@testing-library/react';

export const startFooterOf = () => {
  const footer = document.querySelector<HTMLElement>('[data-composer-footer]');
  if (footer === null) {
    throw new Error('Expected the composer footer of the start form');
  }
  return within(footer);
};
