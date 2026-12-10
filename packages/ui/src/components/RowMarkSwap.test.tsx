// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { RowMarkSwap } from './RowMarkSwap';
import { SelectionCheckbox } from './SelectionCheckbox';

const SELECTING_MARKER = 'group-data-[selecting=true]/select-list';

describe('RowMarkSwap', () => {
  afterEach(cleanup);

  it('hides the mark under the same list marker that reveals the checkbox', () => {
    const { container, getByRole } = render(
      <div data-selecting className="group/select-list">
        <RowMarkSwap
          mark={<span data-testid="mark" />}
          control={
            <SelectionCheckbox checked={false} label="Select row" onToggle={() => undefined} />
          }
          isChecked={false}
        />
      </div>,
    );

    const markSlot = container.querySelector('[data-testid="mark"]')?.parentElement;
    const checkboxSlot = getByRole('checkbox').closest('span[class*="opacity"]');
    expect(markSlot?.className).toContain(`${SELECTING_MARKER}:opacity-0`);
    expect(checkboxSlot?.className).toContain(`${SELECTING_MARKER}:opacity-100`);
    expect(markSlot?.className).not.toContain('is-selecting');
  });
});
