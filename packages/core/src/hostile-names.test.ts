import { describe, expect, it } from 'vitest';
import { extractArtifactBlocks } from './artifacts/grammar';
import { expandWireframePatterns } from './artifacts/wireframe/expandWireframePatterns';
import { parseChildClosing } from './auto/closing';
import { extractCommentResolved, extractHandoff, extractMarkers } from './context/marker-parsing';
import { structuredRunSummary } from './orchestrator/runSummary';

const NAMES = ['constructor', 'toString', 'hasOwnProperty', '__proto__', 'valueOf'];

describe('a name every object inherits, in the text of an agent', () => {
  it('runs with the prototype frozen, like the app', () => {
    expect(Object.isFrozen(Object.prototype)).toBe(true);
  });

  it.each(NAMES.filter((name) => name !== '__proto__'))(
    '%s as an artifact attribute leaves the block readable',
    (name) => {
      const text = `<<artifact kind="plan" ${name}="x" ${name}=y>>\nbody\n<</artifact>>`;
      expect(extractArtifactBlocks(text).map((block) => block.body.trim())).toEqual(['body']);
    },
  );

  it.each(NAMES)('%s as a handoff or comment attribute leaves the marker readable', (name) => {
    expect(extractHandoff(`<<handoff kind=implementer ${name}=x>>`)?.kind).toBe('implementer');
    expect(
      extractCommentResolved(`<<comment-resolved threadId="t-1" commit="abc1234" ${name}="x">>`),
    ).toEqual({ threadId: 't-1', commitSha: 'abc1234' });
  });

  it.each(NAMES)('%s as a question attribute leaves the question readable', (name) => {
    const text = `<<ctx-question ${name}="x">>Which one?<</ctx-question>>`;
    expect(extractMarkers(text).questions.map((question) => question.text)).toEqual(['Which one?']);
  });

  it.each(NAMES)('%s as a closing attribute leaves the step done', (name) => {
    for (const attrs of [`${name}="x"`, `${name}=x`, `${name}="x" y="`]) {
      const text = `Done.\n<<step-done id="child-1" ${attrs}>>`;
      expect(parseChildClosing({ text, childAgentId: 'child-1' }).completion).toBe('done');
    }
  });

  it.each(NAMES)('%s as the text of a step left to do keeps its role', (name) => {
    const summary = structuredRunSummary({ done: [], left: [{ text: name, role: 'tester' }] });
    expect(Object.entries(summary?.leftRoles ?? {})).toEqual([[name, 'tester']]);
  });

  it.each(NAMES)('%s as a wireframe value fills its own placeholder and no other', (name) => {
    const value: unknown = JSON.parse(`{
      "patterns": { "row": { "id": "row", "kind": "text", "text": "{{ total }} {{ valueOf }}" } },
      "screens": [{ "id": "home", "root": {
        "use": "row", "id": "first", "with": { "total": "4", "${name}": "x" }
      } }]
    }`);
    const result = expandWireframePatterns({ value });
    expect(result.status).toBe('expanded');
    expect(JSON.stringify(result)).toContain(name === 'valueOf' ? '"4 x"' : '"4 {{ valueOf }}"');
  });
});
