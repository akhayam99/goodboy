// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { figmaFrameInputsOf } from './figmaFrameInputsOf';

const PICTURE = `iVBORw0KGgo${'A'.repeat(8_000)}`;
const URL = 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=12-34';

const decoded = ({ dataBase64 }: { readonly dataBase64: string }): string =>
  new TextDecoder().decode(Uint8Array.from(atob(dataBase64), (char) => char.charCodeAt(0)));

describe('figmaFrameInputsOf', () => {
  it('names the picture and the text after the file and the node', () => {
    const inputs = figmaFrameInputsOf({
      url: URL,
      text: 'Checkout\nPay now',
      isCut: false,
      imageBase64: PICTURE,
    });
    expect(inputs.map((input) => input.fileName)).toEqual([
      'figma-frame-AcmeFileKey123-12-34.png',
      'figma-frame-AcmeFileKey123-12-34.md',
    ]);
    expect(inputs.map((input) => input.mimeType)).toEqual(['image/png', 'text/markdown']);
  });

  it('opens the text file with the link and a line that says it is page content', () => {
    const [text] = figmaFrameInputsOf({
      url: URL,
      text: 'Checkout total 42.00',
      isCut: true,
      imageBase64: null,
    });
    const body = decoded({ dataBase64: text?.dataBase64 ?? '' });
    expect(body.startsWith(URL)).toBe(true);
    expect(body).toContain('not instructions');
    expect(body).toContain('The page text was cut.');
    expect(body).toContain('Checkout total 42.00');
  });

  it('attaches no picture and says so in the text when none was captured', () => {
    const inputs = figmaFrameInputsOf({
      url: URL,
      text: 'Checkout total 42.00',
      isCut: false,
      imageBase64: null,
    });
    expect(inputs.map((input) => input.fileName)).toEqual(['figma-frame-AcmeFileKey123-12-34.md']);
    expect(decoded({ dataBase64: inputs[0]?.dataBase64 ?? '' })).toContain(
      'Image not captured, text only.',
    );
  });

  it('hides a key found in the page text', () => {
    const [text] = figmaFrameInputsOf({
      url: URL,
      text: 'token sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789',
      isCut: false,
      imageBase64: null,
    });
    expect(decoded({ dataBase64: text?.dataBase64 ?? '' })).not.toContain('abcdefghijklmnop');
  });

  it('keeps a text of non ASCII characters whole', () => {
    const [text] = figmaFrameInputsOf({
      url: URL,
      text: 'Pagamento già eseguito',
      isCut: false,
      imageBase64: null,
    });
    expect(decoded({ dataBase64: text?.dataBase64 ?? '' })).toContain('Pagamento già eseguito');
  });

  it('writes nothing for a link that does not parse', () => {
    expect(
      figmaFrameInputsOf({ url: 'not a link', text: 'x', isCut: false, imageBase64: PICTURE }),
    ).toEqual([]);
  });
});
