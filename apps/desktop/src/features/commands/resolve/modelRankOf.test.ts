import { catalogModelForId, setLiveModels } from '@goodboy/core/providers';
import { afterEach, describe, expect, it } from 'vitest';
import { modelRankOf } from './modelRankOf';

const LISTED = 'harborline-fast';

afterEach(() => {
  setLiveModels({ providerId: 'cursor', ids: [] });
});

describe('modelRankOf', () => {
  it('gives no rank to a model known only from the live list, so a tier word never picks it', () => {
    setLiveModels({ providerId: 'cursor', ids: [LISTED] });

    expect(catalogModelForId({ provider: 'cursor', modelId: LISTED })?.isRuntime).toBe(true);
    expect(modelRankOf({ model: LISTED })).toBeUndefined();
  });

  it('ranks a catalogued model', () => {
    expect(modelRankOf({ model: 'gpt-5.6-luna' })).toBeGreaterThanOrEqual(0);
  });
});
