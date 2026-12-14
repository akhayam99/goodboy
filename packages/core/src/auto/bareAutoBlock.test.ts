import { describe, expect, it } from 'vitest';
import { stripControlMarkers } from '../context/marker-parsing';
import { parseAutoBlock, parseAutoPlanBlocks } from './autoBlock';

const PLAN =
  '{"action":"plan","title":"Ship ledger export","approach":"Scout then build","steps":[{"id":"1","title":"Map ledger-core","task":"Read the export code"},{"id":"2","title":"Build the export","task":"Write the export"}]}';

describe('a Lead block written without markers', () => {
  it('hides a whole reply that is one JSON object', () => {
    expect(stripControlMarkers(PLAN)).toBe('');
  });

  it('hides a fenced object and keeps the prose before it', () => {
    expect(stripControlMarkers(`Here is the plan.\n\n\`\`\`json\n${PLAN}\n\`\`\``)).toBe(
      'Here is the plan.',
    );
  });

  it('hides an object after prose', () => {
    expect(stripControlMarkers(`Plan below.\n${PLAN}`)).toBe('Plan below.');
  });

  it.each([
    '{',
    '{"act',
    '{"action":"pla',
    '{"action":"plan","title":"Ship led',
    '{"action":"plan","steps":[{"id":"1","title":"a"},',
  ])('hides the partial object %s while it streams', (partial) => {
    expect(stripControlMarkers(`Working.\n${partial}`)).not.toContain('action');
    expect(stripControlMarkers(`Working.\n${partial}`)).not.toContain('{"');
  });

  it('keeps ordinary braces and other objects', () => {
    expect(stripControlMarkers('Use {"name":"x"} here')).toBe('Use {"name":"x"} here');
    expect(stripControlMarkers('The block ends with {')).toContain('{');
  });

  it('parses a trailing object as the block', () => {
    const parsed = parseAutoBlock({ text: `Plan below.\n\`\`\`json\n${PLAN}\n\`\`\`` });
    expect(parsed.kind).toBe('block');
    expect(parsed.kind === 'block' ? parsed.block.action : null).toBe('plan');
  });

  it('parses an object on its own lines even when prose follows', () => {
    const parsed = parseAutoBlock({ text: `Plan below.\n${PLAN}\nThat is the plan.` });
    expect(parsed.kind === 'block' ? parsed.block.action : null).toBe('plan');
  });

  it('does not parse an object that sits inside a sentence', () => {
    expect(parseAutoBlock({ text: `Send ${PLAN} to the endpoint.` }).kind).toBe('none');
  });

  it('refuses a malformed object on its own lines', () => {
    const broken = '{"action":"plan","title":"x","steps":[{"id":"1",}]}';
    expect(parseAutoBlock({ text: `Plan below.\n${broken}` }).kind).toBe('invalid');
  });

  it('hides a block that prose follows and keeps both prose parts', () => {
    expect(stripControlMarkers(`Plan below.\n${PLAN}\nThat is the plan.`)).toBe(
      'Plan below.\n\nThat is the plan.',
    );
  });

  it('hides a fenced block that prose follows', () => {
    expect(stripControlMarkers(`Plan below.\n\`\`\`json\n${PLAN}\n\`\`\`\nOk?`)).toBe(
      'Plan below.\n\nOk?',
    );
    expect(stripControlMarkers(`Plan below.\n\`\`\`JSON5\n${PLAN}\n\`\`\``)).toBe('Plan below.');
  });

  it('hides a block written as the whole reply, fenced or bare', () => {
    expect(stripControlMarkers(PLAN)).toBe('');
    expect(stripControlMarkers(`\`\`\`json\n${PLAN}\n\`\`\``)).toBe('');
  });

  it('shows the prose and never the broken JSON of a malformed block', () => {
    const closed = '{"action":"plan","title":"x","steps":[{"id":"1",}]}';
    const cut = '{"action":"plan","title":"x","steps":[{"id":"1","task":"abc';
    const quoted = '{"action":"plan","title":"say "hi"","steps":[]}';
    expect(stripControlMarkers(`Plan below.\n${closed}`)).toBe('Plan below.');
    expect(stripControlMarkers(`Plan below.\n${closed}\nOk?`)).toBe('Plan below.\n\nOk?');
    expect(stripControlMarkers(`Plan below.\n${cut}`)).toBe('Plan below.');
    expect(stripControlMarkers(`Plan below.\n${quoted}`)).not.toContain('action');
    expect(stripControlMarkers(`Plan below.\n\`\`\`json\n${closed}\n\`\`\``)).toBe('Plan below.');
  });

  it('reads the action wherever it sits in the object', () => {
    const titled = PLAN.replace('"action":"plan",', '').replace(/\}$/, ',"action":"plan"}');
    expect(parseAutoBlock({ text: titled }).kind).toBe('block');
    expect(stripControlMarkers(`Plan below.\n${titled}`)).toBe('Plan below.');
  });

  it('keeps an object that is an example and not a Lead reply', () => {
    const example = 'Send {"action":"close","id":123} to the endpoint.';
    expect(stripControlMarkers(example)).toBe(example);
    expect(stripControlMarkers(`Use ${PLAN} as the body.`)).toContain('"action":"plan"');
    expect(stripControlMarkers('The body is:\n{"action":"close","id":123}')).toContain('"id":123');
  });

  describe('a plan written beside a fenced delegate block', () => {
    const DELEGATE =
      '<<auto>>{"action":"delegate","requestId":"r1","children":[{"role":"scout","title":"Map","task":"Read","reason":"read","step":"1"}]}<</auto>>';

    it('is read as an earlier plan', () => {
      const parsed = parseAutoPlanBlocks({ text: `Plan first.\n${PLAN}\n${DELEGATE}` });
      expect(parsed).toHaveLength(1);
      expect(parsed[0]?.kind === 'block' ? parsed[0].block.action : null).toBe('plan');
    });

    it('is reported as not saved when it is malformed', () => {
      const broken = '{"action":"plan","title":"x","steps":[{"id":"1",}]}';
      const parsed = parseAutoPlanBlocks({ text: `Plan first.\n${broken}\n${DELEGATE}` });
      expect(parsed[0]?.kind).toBe('invalid');
    });

    it('never reaches the screen', () => {
      expect(stripControlMarkers(`Plan first.\n${PLAN}\n${DELEGATE}`)).toBe('Plan first.');
    });

    it('does not read the final bare block as an earlier plan', () => {
      expect(parseAutoPlanBlocks({ text: `Plan below.\n${PLAN}` })).toHaveLength(0);
    });
  });

  describe('which block wins', () => {
    const HOLD = '{"action":"hold","reason":"Waiting on Northwind"}';
    const BROKEN = '{"action":"plan","title":"x","steps":[{"id":"1",}]}';

    it('refuses a later broken block instead of running an earlier valid one', () => {
      const parsed = parseAutoBlock({ text: `First.\n${HOLD}\nThen.\n${BROKEN}` });
      expect(parsed.kind).toBe('invalid');
    });

    it('runs the last valid block when no later one is broken', () => {
      const parsed = parseAutoBlock({ text: `First.\n${BROKEN}\nThen.\n${HOLD}` });
      expect(parsed.kind === 'block' ? parsed.block.action : null).toBe('hold');
    });

    it('skips a whole object that is not an action and its nested values', () => {
      const wrapper = `{"example":\n${HOLD}\n}`;
      expect(parseAutoBlock({ text: `Shape:\n${wrapper}` }).kind).toBe('none');
      expect(stripControlMarkers(`Shape:\n${wrapper}`)).toContain('"example"');
    });

    it('continues past a stray brace in prose', () => {
      const parsed = parseAutoBlock({ text: `Set { aside.\n${HOLD}` });
      expect(parsed.kind === 'block' ? parsed.block.action : null).toBe('hold');
      expect(stripControlMarkers(`Set { aside.\n${HOLD}`)).toContain('Set {');
    });

    it('never reads a plan inside a marked block as a bare plan', () => {
      const text = `<<auto>>\n${PLAN}\n<</auto>>\n<<auto>>{"action":"hold","reason":"x"}<</auto>>`;
      expect(parseAutoPlanBlocks({ text })).toHaveLength(1);
    });

    it('hides a partial plan that stands alone beside a marked block', () => {
      const partial = '{"action":"plan","title":"Ship led';
      const text = `<<auto>>{"action":"hold","reason":"x"}<</auto>>\nPlan:\n${partial}`;
      expect(stripControlMarkers(text)).not.toContain('"action":"plan"');
      expect(stripControlMarkers(`<<auto>>${PLAN}<</auto>>\nUse ${partial}`)).toContain(partial);
    });
  });

  it('keeps an example beside a block with markers', () => {
    const text = `<<auto>>${PLAN}<</auto>>\nThe body is {"action":"finish"}`;
    expect(stripControlMarkers(text)).toContain('"finish"');
  });
});

describe('a hostile reply of braces', () => {
  const inputs = [
    '{"a":'.repeat(40_000),
    '{'.repeat(200_000),
    '{\n'.repeat(100_000),
    '{}'.repeat(100_000),
    '{"action":"x"'.repeat(15_000),
    `\`\`\`json\n{"action":"finish","summary":"x"}${'\t'.repeat(100_000)}\`\`\`${'\t'.repeat(100_000)}`,
    `${'\t'.repeat(100_000)}\`\`\`${'\t'.repeat(100_000)}{"action":"finish"}`,
  ];

  it('is scanned to the end, well inside the test timeout', () => {
    for (const text of inputs) {
      expect(parseAutoBlock({ text })).toBeDefined();
      expect(stripControlMarkers(text).length).toBeGreaterThanOrEqual(0);
      expect(parseAutoPlanBlocks({ text })).toBeDefined();
    }
  });
});
