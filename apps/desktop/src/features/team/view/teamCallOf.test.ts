// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { teamCallOf } from './teamCallOf';

describe('teamCallOf', () => {
  it.each([
    ['@here deploy at 17:00', { name: '@here', rest: 'deploy at 17:00' }],
    ['deploy at 17:00 @channel', { name: '@channel', rest: 'deploy at 17:00 @channel' }],
    ['@everyone', { name: '@everyone', rest: '' }],
    ['@hereford is a town', null],
    ['write to ops@here.example', null],
    ['nothing to see', null],
  ])('reads %s', (line, expected) => {
    expect(teamCallOf({ line })).toEqual(expected);
  });
});
