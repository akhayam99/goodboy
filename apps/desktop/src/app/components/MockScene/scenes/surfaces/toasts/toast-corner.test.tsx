// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TOAST_CORNER_SCENES } from './toast-corner';

afterEach(cleanup);

describe('toast corner scenes', () => {
  it('mounts the floating window in both themes', async () => {
    for (const Scene of Object.values(TOAST_CORNER_SCENES)) {
      const view = render(<Scene />);
      expect(await screen.findByText('Harborline sync')).toBeTruthy();
      view.unmount();
    }
    expect(Object.keys(TOAST_CORNER_SCENES)).toHaveLength(2);
  });
});
