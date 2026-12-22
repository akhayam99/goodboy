import { describe, expect, it } from 'vitest';
import { PROVIDER_IDS, type CatalogModel, type ModelKey, type ProviderId } from '@goodboy/types';
import { MODEL_CATALOGS } from './catalogs';
import { followCatalogHidden } from './followCatalogHidden';
import { latestInGroup } from './latestInGroup';
import { parseSeenModels } from './modelVisibility';

type Line = {
  readonly provider: ProviderId;
  readonly newest: ModelKey;
  readonly before: ModelKey;
  readonly older: ModelKey;
};

const lineWithThreeVersions = (): Line => {
  for (const provider of PROVIDER_IDS) {
    const catalog: ReadonlyArray<CatalogModel> = MODEL_CATALOGS[provider];
    for (const model of catalog) {
      const { group, checkpoint } = model.presentation;
      const [newest, before, older] = latestInGroup({
        provider,
        group,
        ...(checkpoint != null && { checkpoint }),
      });
      if (newest !== undefined && before !== undefined && older !== undefined) {
        return { provider, newest: newest.key, before: before.key, older: older.key };
      }
    }
  }
  throw new Error('no line with three versions');
};

const LINE = lineWithThreeVersions();

const seenBeforeNewest = () => ({
  [LINE.provider]: MODEL_CATALOGS[LINE.provider]
    .map((model) => model.key)
    .filter((key) => key !== LINE.newest),
});

const hiddenOf = ({ keys }: { readonly keys: ReadonlyArray<ModelKey> }) => ({
  [LINE.provider]: keys,
});

describe('a saved hidden list that follows the catalog', () => {
  it('hides the superseded model of a line when a newer one ships', () => {
    const followed = followCatalogHidden({
      hidden: hiddenOf({ keys: [LINE.older] }),
      seen: seenBeforeNewest(),
      keep: {},
    });

    expect(followed.hidden[LINE.provider]).toContain(LINE.before);
    expect(followed.hidden[LINE.provider]).not.toContain(LINE.newest);
  });

  it('leaves a model the user showed by hand shown', () => {
    const followed = followCatalogHidden({
      hidden: hiddenOf({ keys: [] }),
      seen: seenBeforeNewest(),
      keep: {},
    });

    expect(followed.hidden[LINE.provider]).not.toContain(LINE.older);
  });

  it('never hides the current pick', () => {
    const followed = followCatalogHidden({
      hidden: hiddenOf({ keys: [LINE.older] }),
      seen: seenBeforeNewest(),
      keep: hiddenOf({ keys: [LINE.before] }),
    });

    expect(followed.hidden[LINE.provider]).not.toContain(LINE.before);
  });

  it('changes nothing on a second boot', () => {
    const first = followCatalogHidden({
      hidden: hiddenOf({ keys: [LINE.older] }),
      seen: seenBeforeNewest(),
      keep: {},
    });

    const second = followCatalogHidden({ hidden: first.hidden, seen: first.seen, keep: {} });

    expect(second).toEqual(first);
  });

  it('records the catalog and hides nothing when no list was seen before', () => {
    const followed = followCatalogHidden({
      hidden: hiddenOf({ keys: [LINE.older] }),
      seen: null,
      keep: {},
    });

    expect(followed.hidden).toEqual(hiddenOf({ keys: [LINE.older] }));
    expect(followed.seen[LINE.provider]).toContain(LINE.newest);
  });

  it('reads a malformed seen list as none', () => {
    expect(parseSeenModels({ raw: 'not json' })).toBeNull();
    expect(parseSeenModels({ raw: '[]' })).toBeNull();
    expect(parseSeenModels({ raw: null })).toBeNull();
  });
});
