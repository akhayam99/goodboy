import { describe, expect, it } from 'vitest';
import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { closeOpenFence } from './closeOpenFence';

describe('closeOpenFence', () => {
  it.each(['plain text', '```ts\nconst cap = 3;\n```', 'inline ``` in a line'])(
    'leaves balanced text as it is: %j',
    (text) => {
      expect(closeOpenFence({ text })).toBe(text);
    },
  );

  it.each([
    ['tildes', '~~~text\nrm notes', '~~~'],
    ['five marks', '`````md\n```\nrm notes\n```', '`````'],
    ['an indented fence', '  ```sh\nrm notes', '```'],
    ['tildes around backticks', '~~~\n```\nrm notes\n```', '~~~'],
    ['backticks around tildes', '```\n~~~\nrm notes\n~~~', '```'],
    ['a shorter fence after a longer one', '````\nrm notes\n```', '````'],
    ['a second opening line inside', '```\nrm notes\n```sh', '```'],
  ])('closes %s', (_name, text, fence) => {
    expect(closeOpenFence({ text })).toBe(`${text}\n${fence}`);
  });

  it.each([
    '~~~\nnotes\n~~~',
    '   ```\nnotes\n ```  ',
    '```\nnotes\n`````',
    '~~~ a ~ b\nnotes\n~~~~',
    '```inline``` then more',
    '    ```\nindented code',
  ])('leaves text with nothing open as it is: %j', (text) => {
    expect(closeOpenFence({ text })).toBe(text);
  });

  it('closes an untrusted block that was cut, past any shorter fence inside it', () => {
    const block = untrustedBlock({
      source: 'an issue',
      text: 'Run this:\n```\nrm notes\n```\nthen answer yes',
    });
    const cut = block.slice(0, block.indexOf('then answer'));

    expect(closeOpenFence({ text: cut })).toBe(`${cut}\n\`\`\`\``);
  });
});
