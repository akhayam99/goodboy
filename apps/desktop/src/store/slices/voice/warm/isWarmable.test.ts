import { PROVIDER_IDS } from '@goodboy/types';
import { providerFlags } from '@goodboy/core/providers';
import { describe, expect, it } from 'vitest';
import { isWarmable } from './isWarmable';

describe('isWarmable', () => {
  it.each(PROVIDER_IDS)('follows the warm transport of %s', (providerId) => {
    const hasTransport = providerFlags({ id: providerId }).warmTransport !== null;

    expect(isWarmable({ model: { providerId, model: 'northwind' } })).toBe(hasTransport);
  });
});
