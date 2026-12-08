// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRef } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PromptFieldFiles } from '../../../../../shared/components/PromptField';
import { StartPlusMenu } from '.';

const filesOf = (): PromptFieldFiles => ({
  attachments: [],
  isDragging: false,
  composerRef: createRef(),
  fileInputRef: createRef(),
  onPaste: vi.fn(),
  onFileInputChange: vi.fn(),
  onRemove: vi.fn(),
});

afterEach(cleanup);

describe('StartPlusMenu', () => {
  it('keeps Attach files first and adds the given entries', () => {
    const picked: Array<string> = [];
    render(
      <StartPlusMenu
        files={filesOf()}
        isDisabled={false}
        entries={[
          {
            kind: 'item',
            key: 'use-workflow',
            label: 'Use a workflow',
            onSelect: () => {
              picked.push('use-workflow');
            },
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add to message' }));
    const items = screen.getAllByRole('menuitem').map((item) => item.textContent);
    expect(items[0]).toContain('Attach files');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Use a workflow' }));

    expect(picked).toEqual(['use-workflow']);
  });

  it('turns the plus button off while the start is busy', () => {
    render(<StartPlusMenu files={filesOf()} isDisabled entries={[]} />);

    expect(screen.getByRole('button', { name: 'Add to message' }).hasAttribute('disabled')).toBe(
      true,
    );
  });
});
