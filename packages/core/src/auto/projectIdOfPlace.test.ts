import { brandId, type ProjectId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { folderPlaceIdOf } from './folderPlaceId';
import { projectIdOfPlace } from './projectIdOfPlace';

describe('the id of a folder as a place', () => {
  it('goes to the place and back to the same project', () => {
    const projectId = brandId<ProjectId>({ value: 'project-harborline' });

    const placeId = folderPlaceIdOf({ projectId });

    expect(placeId).toBe('folder:project-harborline');
    expect(projectIdOfPlace({ placeId })).toBe(projectId);
  });

  it('answers null for the id of a mount and for a place that names no project', () => {
    expect(projectIdOfPlace({ placeId: 'mount-ledger-core' })).toBeNull();
    expect(projectIdOfPlace({ placeId: 'folder:' })).toBeNull();
  });
});
