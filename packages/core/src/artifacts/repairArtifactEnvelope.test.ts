import { describe, expect, it } from 'vitest';
import { locateArtifactBlocks, locateArtifactSpans } from './locateArtifactBlocks';

const BODY = '# Plan\n<<handoff kind=planner reason="x">>\n{"a":"<<handoff kind=planner>>"}';

describe('artifact envelope repair', () => {
  it('keeps the body verbatim while repairing the envelope', () => {
    const text = `<<artifact kind=report>>\n${BODY}\n<</artifact>>`;
    const [block] = locateArtifactBlocks(text);
    expect(block?.body).toBe(BODY);
    expect(block?.attrs['kind']).toBe('report');
  });

  it('completes a span whose closer has a stray bracket, with original offsets', () => {
    const text = `intro\n<<artifact kind="plan">>\n${BODY}\n</artifact>>\nend`;
    const [span] = locateArtifactSpans(text);
    expect(span?.complete).toBe(true);
    expect(text.slice(span?.bodyStart, span?.bodyEnd)).toBe(BODY);
    expect(text.slice(span?.end)).toBe('end');
  });

  it('finds an escaped opener and leaves the payload out of the prose', () => {
    const text = `lead\n\\<\\<artifact kind="plan"\\>\\>\n${BODY}\n<</artifact>>`;
    const [span] = locateArtifactSpans(text);
    expect(span?.complete).toBe(true);
    expect(text.slice(0, span?.start)).toBe('lead\n');
    expect(text.slice(span?.bodyStart, span?.bodyEnd)).toBe(BODY);
  });
});
