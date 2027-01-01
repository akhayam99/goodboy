// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { isStopExitCode } from './isStopExitCode';

describe('isStopExitCode', () => {
  it.each([
    ['Ctrl+C on macOS and Linux', 130],
    ['a request to end', 143],
    ['Ctrl+C on Windows, as PowerShell says it', -1_073_741_510],
    ['Ctrl+C on Windows, unsigned', 3_221_225_786],
  ])('reads %s as a stop', (_name, exitCode) => {
    expect(isStopExitCode({ exitCode })).toBe(true);
  });

  it.each([
    ['a success', 0],
    ['a failure', 1],
    ['a kill by the system', 137],
    ['a crash on a bad address', 139],
    ['a crash on a bad address on Windows', -1_073_741_819],
    ['an unknown end', -1],
  ])('does not read %s as a stop', (_name, exitCode) => {
    expect(isStopExitCode({ exitCode })).toBe(false);
  });
});
