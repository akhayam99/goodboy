// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BackButton } from '../components/BackButton';
import { ArrowLeft } from '../icons';
import { findGlyphs } from '../icons/testing/findGlyphs';

afterEach(cleanup);

describe('BackButton', () => {
  it('shows the arrow and says which page it lands on', () => {
    const onBack = vi.fn();
    render(<BackButton word="Lead" onBack={onBack} />);
    const button = screen.getByRole('button', { name: 'Back to Lead' });

    expect(button.textContent).toBe('Back to Lead');
    expect(findGlyphs({ root: button, icons: [ArrowLeft] })).toHaveLength(1);
    fireEvent.click(button);
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('names no page and does nothing while the page is not known yet', () => {
    const onBack = vi.fn();
    render(<BackButton word={null} onBack={onBack} />);
    const button = screen.getByRole('button', { name: 'Back' });

    expect(button.textContent).toBe('');
    fireEvent.click(button);
    expect(onBack).not.toHaveBeenCalled();
  });
});
