// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { isAskingForAnswer } from './isAskingForAnswer';

describe('isAskingForAnswer', () => {
  it.each([
    ['a yes or no', 'Replace the copy in ~/.local/bin? [y/N] '],
    ['a plain question', 'Add it to your PATH?'],
    ['a password', '[sudo] password for dana: '],
    ['a key press', 'Press Enter to continue'],
    ['a field', 'Enter the folder to use: '],
    ['a menu', '? Where should it go\n\u001b[36m❯ This account\u001b[39m\n  Every account'],
  ])('sees %s', (_name, tail) => {
    expect(isAskingForAnswer({ tail })).toBe(true);
  });

  it.each([
    ['nothing at all', ''],
    ['a download', 'Setting up Claude Code...\r\nDownloading version 2.1.358\r\n'],
    ['a progress bar', '\r######      34.1%'],
    ['an old question with an answer after it', 'Continue? [y/N] y\nDownloading'],
    ['a label with a colon', 'Downloading:'],
  ])('does not see one in %s', (_name, tail) => {
    expect(isAskingForAnswer({ tail })).toBe(false);
  });
});
