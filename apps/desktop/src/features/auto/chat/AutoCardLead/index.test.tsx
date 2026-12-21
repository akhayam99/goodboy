// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AutoCardLead } from '.';

afterEach(cleanup);

const LINES = [
  { key: 'a1', atMs: 1, text: 'Its model was refused (model_not_available), so a new one starts.' },
  { key: 'a2', atMs: 2, text: 'It failed: rate_limit.' },
];

describe('AutoCardLead', () => {
  it('hides reason codes in the preview and in the opened lines', () => {
    render(<AutoCardLead lines={LINES} />);
    const card = screen.getByTestId('card-lead');

    expect(card.textContent).not.toContain('model_not_available');

    fireEvent.click(card.querySelector('button') ?? card);

    expect(card.textContent).toContain('so a new one starts');
    expect(card.textContent).not.toContain('model_not_available');
    expect(card.textContent).not.toContain('rate_limit');
  });
});
