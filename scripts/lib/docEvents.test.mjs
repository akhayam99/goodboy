import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { deadEventLines } from './docEvents.mjs';

const deadIn = ({ doc }) =>
  deadEventLines({
    path: 'docs/event-bus.md',
    doc,
    knownNames: new Set(['goodboy:new-session', 'goodboy:link-issue', 'turn_event']),
  });

describe('deadEventLines', () => {
  it('passes events of the code, with an id suffix too, and the other cells of a row', () => {
    const doc = [
      '| Event | Payload |',
      '| --- | --- |',
      '| `goodboy:new-session` | `{ path }` |',
      '| `goodboy:link-issue:<sessionId>` | none |',
      '| `turn_event` | `runId` |',
      'Names follow `goodboy:verb-noun`, built by `startRunEventName`.',
    ];
    assert.deepEqual(deadIn({ doc: doc.join('\n') }), []);
  });

  it('names the line of a dead event in a row, once, and in a sentence', () => {
    const doc = '| `goodboy:gone` | none |\n| `gone_event` | none |\nSee `goodboy:old-door`.';
    const lines = deadIn({ doc });
    assert.equal(lines.length, 3);
    assert.match(lines[0], /^docs\/event-bus\.md:1 no code has the event "goodboy:gone"/);
    assert.match(lines[1], /^docs\/event-bus\.md:2 no code has the event "gone_event"/);
    assert.match(lines[2], /^docs\/event-bus\.md:3 no code has the event "goodboy:old-door"/);
  });
});
