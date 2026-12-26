// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { KeyLineList } from '.';

afterEach(cleanup);

describe('KeyLineList', () => {
  it('opens the rest of the lines below the button that shows them', () => {
    render(<KeyLineList label="Goal" items={['Export the ledger', 'As CSV', 'Once a day']} />);
    const trigger = screen.getByRole('button', { name: 'Show 2 more' });

    fireEvent.click(trigger);

    const rest = screen.getByRole('list', { name: 'More in Goal' });
    expect(trigger.compareDocumentPosition(rest)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(trigger.getAttribute('aria-controls')).toBe(rest.id);
  });
});
