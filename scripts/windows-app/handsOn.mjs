import { controlsOn } from './controlsOn.mjs';
import { waitFor } from './waitFor.mjs';

const FIND_MS = 30_000;
const SETTLE_MS = 150;
const LEFT = { button: 'left', clickCount: 1 };

const middleOf = ([x1, y1, , , x3, y3]) => ({ x: (x1 + x3) / 2, y: (y1 + y3) / 2 });

const isSamePlace = ({ first, second }) =>
  Math.abs(first.x - second.x) < 1 && Math.abs(first.y - second.y) < 1;

export const handsOn = ({ page }) => {
  const placeOf = async ({ node }) => {
    const { quads } = await page.send({
      method: 'DOM.getContentQuads',
      params: { backendNodeId: node },
    });
    return middleOf(quads[0]);
  };

  const find = ({ role, name, isLast = false, timeoutMs = FIND_MS }) =>
    waitFor({
      step: `find the ${role} ${name}`,
      find: async () => {
        const found = (await controlsOn({ page })).filter(
          (control) => control.role === role && name.test(control.name) && !control.isDisabled,
        );
        return found.at(isLast ? -1 : 0);
      },
      timeoutMs,
    });

  const press = async ({ role = 'button', name, isLast, timeoutMs }) => {
    const { node } = await find({ role, name, isLast, timeoutMs });
    await page.send({ method: 'DOM.scrollIntoViewIfNeeded', params: { backendNodeId: node } });
    const place = await waitFor({
      step: `reach the ${role} ${name}`,
      find: async () => {
        const first = await placeOf({ node });
        await new Promise((done) => setTimeout(done, SETTLE_MS));
        const second = await placeOf({ node });
        return isSamePlace({ first, second }) ? second : null;
      },
      timeoutMs: FIND_MS,
    });
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
      const more = type === 'mouseMoved' ? {} : LEFT;
      await page.send({
        method: 'Input.dispatchMouseEvent',
        params: { type, ...place, ...more },
      });
    }
  };

  const type = ({ text }) => page.send({ method: 'Input.insertText', params: { text } });

  const write = async ({ role = 'textbox', name, text, timeoutMs }) => {
    await press({ role, name, timeoutMs });
    await type({ text });
  };

  const key = async ({ key: name, code, number, text }) => {
    const params = { key: name, code, windowsVirtualKeyCode: number };
    await page.send({
      method: 'Input.dispatchKeyEvent',
      params: { type: text === undefined ? 'rawKeyDown' : 'keyDown', ...params, text },
    });
    await page.send({ method: 'Input.dispatchKeyEvent', params: { type: 'keyUp', ...params } });
  };

  const sees = ({ text, timeoutMs = FIND_MS }) =>
    waitFor({
      step: `read on screen: ${text}`,
      find: () =>
        page.read({ expression: `document.body.innerText.includes(${JSON.stringify(text)})` }),
      timeoutMs,
    });

  return { find, press, type, write, key, sees };
};
