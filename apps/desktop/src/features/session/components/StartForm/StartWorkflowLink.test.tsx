// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StartWorkflowLink } from './StartWorkflowLink';

const openWorkflowsPage = vi.hoisted(() => vi.fn());

vi.mock('../../../settings/openWorkflowsPage', () => ({ openWorkflowsPage }));

afterEach(() => {
  cleanup();
  openWorkflowsPage.mockClear();
});

describe('StartWorkflowLink', () => {
  it('names its page and opens it, as a link and not as a popover', () => {
    render(<StartWorkflowLink isDisabled={false} />);

    const chip = screen.getByRole('button', { name: 'Open Lead and workflows settings' });
    expect(chip.textContent).toBe('Workflow: Default');
    expect(chip.getAttribute('aria-haspopup')).toBeNull();
    fireEvent.click(chip);
    expect(openWorkflowsPage).toHaveBeenCalledOnce();
  });

  it('stays still while the run starts', () => {
    render(<StartWorkflowLink isDisabled />);

    fireEvent.click(screen.getByRole('button', { name: 'Open Lead and workflows settings' }));
    expect(openWorkflowsPage).not.toHaveBeenCalled();
  });
});
