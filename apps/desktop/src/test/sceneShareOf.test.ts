// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { sceneShareOf } from './sceneShareOf';

const IDS = ['board', 'calendar', 'inbox', 'mail', 'team'];

describe('sceneShareOf', () => {
  it('gives every scene when nobody asks for a share', () => {
    expect(sceneShareOf({ ids: IDS, share: undefined })).toEqual(IDS);
    expect(sceneShareOf({ ids: IDS, share: '' })).toEqual(IDS);
  });

  it('puts every scene in one share and no scene in two', () => {
    const shares = ['1/2', '2/2'].map((share) => sceneShareOf({ ids: IDS, share }));
    expect([...shares.flat()].sort()).toEqual(IDS);
  });

  it.each(['0/2', '3/2', '1', 'x'])('refuses the share %s', (share) => {
    expect(() => sceneShareOf({ ids: IDS, share })).toThrow('GOODBOY_SCENE_SHARE');
  });
});
