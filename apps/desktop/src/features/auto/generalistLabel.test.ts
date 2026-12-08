// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { NAMES } from '../../shared/utils/names';
import { AGENT_KIND_META } from '../session/agent-kind';

describe('the Generalist while Auto is an experiment', () => {
  it('keeps the plain name in both label sources, without a legacy mark', () => {
    expect(AGENT_KIND_META.generic.label).toBe('Generalist');
    expect(AGENT_KIND_META.generic.noun).toBe('Generalist');
    expect(NAMES.role.custom).toBe('Generalist');
    expect(JSON.stringify([AGENT_KIND_META.generic, NAMES.role.custom])).not.toMatch(/legacy/i);
  });
});
