import { describe, expect, it } from 'vitest';
import { passkeyLabels } from './passkeyLabels';

const NOON = new Date(2026, 10, 3, 12).getTime();
const LATER_THAT_DAY = new Date(2026, 10, 3, 12, 40).getTime();
const NEXT_MONTH = new Date(2026, 11, 9, 12).getTime();

describe('passkeyLabels', () => {
  it('names an account by its name, or by its site when it has none', () => {
    const labels = passkeyLabels({
      items: [
        { credentialId: 'a', site: 'harborline.dev', name: 'dana@harborline.dev', createdMs: NOON },
        { credentialId: 'b', site: 'acme.dev', name: '', createdMs: NEXT_MONTH },
      ],
    });

    expect(labels.get('a')).toEqual({ owner: 'dana@harborline.dev', made: 'Nov 3, 2026' });
    expect(labels.get('b')).toEqual({ owner: 'acme.dev', made: 'Dec 9, 2026' });
  });

  it('adds the day to two accounts of one site that would read the same', () => {
    const labels = passkeyLabels({
      items: [
        { credentialId: 'a', site: 'harborline.dev', name: '', createdMs: NOON },
        { credentialId: 'b', site: 'harborline.dev', name: '', createdMs: NEXT_MONTH },
        { credentialId: 'c', site: 'northwind.dev', name: '', createdMs: NOON },
      ],
    });

    expect(labels.get('a')?.owner).toBe('harborline.dev, made Nov 3, 2026');
    expect(labels.get('b')?.owner).toBe('harborline.dev, made Dec 9, 2026');
    expect(labels.get('c')?.owner).toBe('northwind.dev');
  });

  it('adds the time when the same name was made twice on one day', () => {
    const labels = passkeyLabels({
      items: [
        { credentialId: 'a', site: 'harborline.dev', name: 'dana', createdMs: NOON },
        { credentialId: 'b', site: 'harborline.dev', name: 'dana', createdMs: LATER_THAT_DAY },
      ],
    });

    const first = labels.get('a');
    const second = labels.get('b');
    expect(first?.made).toContain('Nov 3, 2026');
    expect(first?.made).not.toBe('Nov 3, 2026');
    expect(first?.made).not.toBe(second?.made);
    expect(first?.owner).toBe(`dana, made ${first?.made}`);
  });
});
