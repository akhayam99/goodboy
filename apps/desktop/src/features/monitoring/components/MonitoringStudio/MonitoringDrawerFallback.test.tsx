// @vitest-environment happy-dom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { NAMES } from '../../../../shared/utils/names';
import { MonitoringDrawerFallback } from './MonitoringDrawerFallback';

afterEach(cleanup);

describe('the monitor while it opens', () => {
  it('keeps its head and shows skeleton rows, never a blank column', () => {
    render(<MonitoringDrawerFallback onClose={() => undefined} />);

    expect(screen.getByText(NAMES.ports)).toBeDefined();
    expect(screen.getByRole('status', { name: 'Reading ports' })).toBeDefined();
  });
});
