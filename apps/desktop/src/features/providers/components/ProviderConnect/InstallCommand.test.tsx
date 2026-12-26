import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { InstallCommand } from './InstallCommand';

afterEach(cleanup);

const LONG_COMMAND =
  'curl -fsSL https://downloads.harborline.dev/agents/stable/install.sh | bash -s -- --channel stable --prefix "$HOME/.local" --no-modify-path';

describe('the command an install will run', () => {
  it('stands there whole and wraps, so it can be read before Install', () => {
    render(
      <InstallCommand
        command={LONG_COMMAND}
        label="Claude"
        actionLabel="Install"
        onRun={vi.fn()}
      />,
    );

    const command = screen.getByText(LONG_COMMAND);

    expect(command.textContent).toBe(LONG_COMMAND);
    expect(command.className).toContain('whitespace-pre-wrap');
    expect(command.className).not.toMatch(/truncate|line-clamp|overflow-hidden/);
  });
});
