// @vitest-environment happy-dom

import { createRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { DetailsSection } from './index';

afterEach(() => {
  cleanup();
});

describe('DetailsSection', () => {
  it('hands its element to the anchor and marks it highlighted', () => {
    const ref = createRef<HTMLElement>();
    render(
      <DetailsSection
        label="Name"
        anchor="workspace-name"
        anchorState={{ ref, isHighlighted: true }}
      >
        <input aria-label="Workspace name" />
      </DetailsSection>,
    );
    const section = screen.getByLabelText('Workspace name').closest('section');
    expect(ref.current).toBe(section);
    expect(section?.hasAttribute('data-highlighted')).toBe(true);
  });

  it('is not highlighted without an anchor state', () => {
    render(
      <DetailsSection label="Name">
        <input aria-label="Workspace name" />
      </DetailsSection>,
    );
    const section = screen.getByLabelText('Workspace name').closest('section');
    expect(section?.hasAttribute('data-highlighted')).toBe(false);
  });
});
