import { describe, expect, it } from 'vitest';
import { brandId, type ProjectId } from '@goodboy/types';
import { projectIdOfSection, projectSectionOf } from './projectSection';

const LEDGER_CORE = brandId<ProjectId>({ value: 'ledger-core' });

describe('projectSection', () => {
  it('round trips a project id', () => {
    expect(projectIdOfSection({ section: projectSectionOf({ projectId: LEDGER_CORE }) })).toBe(
      LEDGER_CORE,
    );
  });

  it.each([null, undefined, '', 'project:', 'track-with-git', 'models'])(
    'reads no project from %s',
    (section) => {
      expect(projectIdOfSection({ section })).toBeNull();
    },
  );
});
