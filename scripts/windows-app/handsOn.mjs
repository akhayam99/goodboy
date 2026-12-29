import { controlsOn } from './controlsOn.mjs';
import { waitFor } from './waitFor.mjs';

const FIND_MS = 30_000;
const SETTLE_MS = 150;
const LEFT = { button: 'left', clickCount: 1 };

const PLACE_ON_TOP = `function () {
  this.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  const { left, top, width, height } = this.getBoundingClientRect();
  const place = { x: left + width / 2, y: top + height / 2 };
  const onTop = document.elementFromPoint(place.x, place.y);
  return this.contains(onTop) ? place : null;
}`;

export const handsOn = ({ page }) => {
  const placeOf = async ({ node }) => {
    const { object } = await page.send({
      method: 'DOM.resolveNode',
      params: { backendNodeId: node },
    });
    const { result } = await page.send({
      method: 'Runtime.callFunctionOn',
      params: { objectId: object.objectId, functionDeclaration: PLACE_ON_TOP, returnByValue: true },
    });
    return result.value ?? null;
  };

  const placeAtRest = async ({ node }) => {
    const first = await placeOf({ node });
    if (first === null) {
      return null;
    }
    await new Promise((done) => setTimeout(done, SETTLE_MS));
    const second = await placeOf({ node });
    return second?.x === first.x && second.y === first.y ? second : null;
  };

  const find = ({ role, name, timeoutMs = FIND_MS }) =>
    waitFor({
      step: `find the ${role} ${name}`,
      find: async () =>
        (await controlsOn({ page })).find(
          (control) => control.role === role && name.test(control.name) && !control.isDisabled,
        ),
      timeoutMs,
    });

  const press = async ({ role = 'button', name, timeoutMs = FIND_MS }) => {
    const place = await waitFor({
      step: `press the ${role} ${name}`,
      find: async () => {
        const found = (await controlsOn({ page })).filter(
          (control) => control.role === role && name.test(control.name) && !control.isDisabled,
        );
        for (const { node } of found) {
          const at = await placeAtRest({ node });
          if (at !== null) {
            return at;
          }
        }
        return null;
      },
      timeoutMs,
    });
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
      await page.send({
        method: 'Input.dispatchMouseEvent',
        params: { type, ...place, ...(type === 'mouseMoved' ? {} : LEFT) },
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
