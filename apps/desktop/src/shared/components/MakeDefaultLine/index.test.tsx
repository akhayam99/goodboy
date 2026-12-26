// @vitest-environment happy-dom

import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MakeDefaultLine } from '.';

type SaveParams = {
  readonly value: string;
};

type HarnessProps = {
  readonly write: (params: SaveParams) => Promise<void>;
};

const Harness = ({ write }: HarnessProps) => {
  const [saved, setSaved] = useState('Ask first');
  return (
    <MakeDefaultLine
      picked="Read only"
      saved={saved}
      place="Harborline"
      labelOf={({ value }) => value}
      onSave={async ({ value }) => {
        await write({ value });
        setSaved(value);
      }}
    />
  );
};

const offer = () =>
  screen.getByRole('button', { name: 'Make Read only the default in Harborline' });

afterEach(cleanup);

describe('making a choice the default', () => {
  it('says what the default is now, and Undo puts the old one back', async () => {
    const write = vi.fn(async () => undefined);
    render(<Harness write={write} />);

    fireEvent.click(offer());
    expect((await screen.findByRole('status')).textContent).toContain(
      'The default in Harborline is now Read only.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(offer()).toBeDefined());
    expect(write.mock.calls).toEqual([[{ value: 'Read only' }], [{ value: 'Ask first' }]]);
  });

  it('keeps the old default when the save fails, and Retry tries the same choice', async () => {
    const write = vi
      .fn(async () => undefined)
      .mockRejectedValueOnce(new Error('database is locked'));
    render(<Harness write={write} />);

    fireEvent.click(offer());
    expect((await screen.findByRole('alert')).textContent).toContain(
      "Couldn't save it. The default is still Ask first.",
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByText('The default in Harborline is now Read only.');
    expect(write).toHaveBeenLastCalledWith({ value: 'Read only' });
  });

  it('says so when Undo fails, and Retry puts the old one back', async () => {
    const write = vi
      .fn(async () => undefined)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('database is locked'));
    render(<Harness write={write} />);

    fireEvent.click(offer());
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      "Couldn't save it. The default is still Read only.",
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByText('The default in Harborline is now Ask first.');
    expect(write).toHaveBeenLastCalledWith({ value: 'Ask first' });
  });
});
