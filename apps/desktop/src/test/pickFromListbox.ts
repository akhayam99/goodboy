import { fireEvent, screen } from '@testing-library/react';

type Params = {
  readonly list: string;
  readonly option: string;
};

export const pickFromListbox = async ({ list, option }: Params): Promise<void> => {
  fireEvent.click(screen.getByRole('combobox', { name: list }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
};
