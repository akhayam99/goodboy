// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const SCRIPT = ['prelude.js', 'chooser.js']
  .map((name) =>
    readFileSync(resolve(__dirname, '../../../src-tauri/src/browser/page_runtime', name), 'utf8'),
  )
  .join('');

type Steps = Readonly<{ steps: string }>;

const heldAfter = ({ steps }: Steps): unknown =>
  runInNewContext(
    `class EventTarget {
      constructor() { this.heard = []; }
      addEventListener(name, work) { this.heard.push([name, work]); }
      removeEventListener(name, work) {
        this.heard = this.heard.filter(([at, known]) => at !== name || known !== work);
      }
      tell(name, isTrusted) {
        for (const [at, work] of [...this.heard]) if (at === name) work({ isTrusted });
      }
    }
    class HTMLElement extends EventTarget { click() { clicks += 1; return 'native'; } }
    class HTMLInputElement extends HTMLElement {
      constructor(kind) { super(); this.kind = kind; }
      get type() { return this.kind; }
      get [Symbol.toStringTag]() { return 'HTMLInputElement'; }
      showPicker() {}
    }
    let clicks = 0;
    let lastTimer = 0;
    const timers = new Map();
    const window = {
      location: {}, EventTarget, HTMLElement, HTMLInputElement,
      setTimeout: (work, ms) => { lastTimer += 1; timers.set(lastTimer, { work, ms }); return lastTimer; },
      clearTimeout: (id) => timers.delete(id),
    };
    (() => {
      ${SCRIPT}
      const held = () => chosenFields.filter((one) => one != null).length;
      const field = new HTMLInputElement('file');
      ${steps}
    })()`,
    { URL },
  );

describe('a file input whose chooser is open', () => {
  it('is held from the click to the change or the cancel of the browser', () => {
    for (const end of ['change', 'cancel']) {
      expect(
        heldAfter({
          steps: `const said = field.click(); const open = held();
            field.tell('${end}', false); const faked = held();
            field.tell('${end}', true);
            return [said, clicks, open, faked, held(), field.heard.length, timers.size].join();`,
        }),
      ).toBe('native,1,1,1,0,0,0');
    }
  });

  it('is let go after ten minutes, and is held once however often it is clicked', () => {
    expect(
      heldAfter({
        steps: `field.click(); field.showPicker(); const open = held();
          const [{ work, ms }] = [...timers.values()]; work();
          return [open, ms, held(), field.heard.length].join();`,
      }),
    ).toBe('1,600000,0,0');
  });

  it('is one of eight at most', () => {
    expect(
      heldAfter({
        steps: `for (let at = 0; at < 20; at += 1) new HTMLInputElement('file').click();
          return [held(), timers.size].join();`,
      }),
    ).toBe('8,8');
  });

  it('leaves every other click alone', () => {
    expect(
      heldAfter({
        steps: `new HTMLInputElement('checkbox').click(); new HTMLElement().click();
          return [clicks, held()].join();`,
      }),
    ).toBe('2,0');
  });
});
