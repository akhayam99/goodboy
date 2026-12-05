// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACP_PRESETS } from '@goodboy/core/providers';
import { PROVIDER_IDS } from '@goodboy/types';
import { PROVIDER_LABEL } from './providerLabel';
import { PROVIDER_BRAND } from './components/provider-brand';

const readRepoFile = ({ path }: { readonly path: string }) =>
  readFileSync(new URL(`../../../../../${path}`, import.meta.url), 'utf8');

const INTEGRATED_PROVIDERS: ReadonlyArray<{
  readonly id: string;
  readonly name: string;
  readonly mark: string;
}> = JSON.parse(readRepoFile({ path: 'website/src/lib/integratedProviders.json' }));

const BRAND_SOURCE_IDS = JSON.parse(
  readRepoFile({ path: 'website/src/components/brandIcons.source.json' }),
).map((source: { readonly id: string }) => source.id);

const CONNECT_HEADINGS = readRepoFile({ path: 'docs/providers/connect.md' })
  .split('\n')
  .filter((line) => line.startsWith('## '));

const isProviderId = (value: string): value is (typeof PROVIDER_IDS)[number] =>
  PROVIDER_IDS.some((id) => id === value);

describe('the list of integrated providers', () => {
  it('names every provider id the app has, bar the two open ones', () => {
    const listed = INTEGRATED_PROVIDERS.map((provider) => provider.id);
    const missing = PROVIDER_IDS.filter(
      (id) => id !== 'custom' && id !== 'acp' && !listed.includes(id),
    );
    expect(missing).toEqual([]);
  });

  it('uses the names the app shows', () => {
    INTEGRATED_PROVIDERS.forEach((provider) => {
      if (isProviderId(provider.id)) {
        expect(PROVIDER_LABEL[provider.id]).toBe(provider.name);
        return;
      }
      const preset = ACP_PRESETS.find((entry) => entry.key === provider.id);
      expect(preset?.name).toBe(provider.name);
    });
  });

  it('keeps a shipped mark for each provider that has one and none for the others', () => {
    INTEGRATED_PROVIDERS.forEach((provider) => {
      const hasSource = BRAND_SOURCE_IDS.includes(provider.id);
      expect(hasSource).toBe(provider.mark === 'shipped');
      if (isProviderId(provider.id)) {
        expect(PROVIDER_BRAND[provider.id]).toBeDefined();
      }
    });
  });

  it('has a section in the connect guide for each provider', () => {
    INTEGRATED_PROVIDERS.forEach((provider) => {
      expect(CONNECT_HEADINGS.some((heading) => heading.includes(provider.name))).toBe(true);
    });
  });
});
