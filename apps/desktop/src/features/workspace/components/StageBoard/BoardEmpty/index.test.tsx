// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BoardEmpty } from './';

afterEach(cleanup);

describe('the empty board', () => {
  it('says what a session is in one short line', () => {
    render(<BoardEmpty />);

    screen.getByRole('heading', { level: 2, name: 'No sessions yet' });
    screen.getByText('One goal, its agents and its branch.');
  });

  it('draws no ghost lanes', () => {
    render(<BoardEmpty />);

    expect(screen.queryAllByRole('group')).toHaveLength(0);
  });

  it('holds a single New session button', () => {
    render(<BoardEmpty />);

    expect(screen.getAllByRole('button', { name: 'New session' })).toHaveLength(1);
  });

  it('starts a new session from that button', () => {
    const onNew = vi.fn();
    window.addEventListener('goodboy:new-session', onNew);
    render(<BoardEmpty />);

    fireEvent.click(screen.getByRole('button', { name: 'New session' }));

    expect(onNew).toHaveBeenCalledOnce();
    window.removeEventListener('goodboy:new-session', onNew);
  });
});
