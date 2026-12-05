import { screen } from '@testing-library/react';

export const spokenStatuses = (): ReadonlyArray<string> =>
  screen
    .queryAllByRole('status')
    .map((node) => node.textContent ?? '')
    .filter((text) => text !== '');
