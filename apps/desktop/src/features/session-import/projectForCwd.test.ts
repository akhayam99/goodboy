// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { aProject } from '@goodboy/types/testing';
import { projectForCwd } from './projectForCwd';

const ledger = aProject({ name: 'ledger-core', rootPath: '/work/ledger-core' });
const nested = aProject({ name: 'notify-relay', rootPath: '/work/ledger-core/notify-relay/' });
const windows = aProject({ name: 'payments-api', rootPath: 'D:\\Work\\payments-api' });
const projects = [ledger, nested, windows];

describe('projectForCwd', () => {
  it.each([
    ['/work/ledger-core', 'ledger-core'],
    ['/work/ledger-core/src', 'ledger-core'],
    ['/work/ledger-core/notify-relay/src', 'notify-relay'],
    ['d:/work/payments-api/src', 'payments-api'],
  ])('finds the closest project of %s', (cwd, name) => {
    expect(projectForCwd({ cwd, projects })?.name).toBe(name);
  });

  it.each([null, '', '/work', '/work/ledger-core-old', '/elsewhere/ledger-core'])(
    'finds none for %s',
    (cwd) => {
      expect(projectForCwd({ cwd, projects })).toBeNull();
    },
  );
});
