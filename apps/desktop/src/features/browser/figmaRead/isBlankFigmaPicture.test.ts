import { describe, expect, it } from 'vitest';
import { isBlankFigmaPicture } from './isBlankFigmaPicture';

type PictureParams = {
  readonly bytes: number;
};

const PNG_HEAD = 'iVBORw0KGgo';

const pictureOf = ({ bytes }: PictureParams): string =>
  PNG_HEAD + 'A'.repeat(Math.ceil((bytes * 4) / 3));

describe('isBlankFigmaPicture', () => {
  it('calls a missing or empty picture blank', () => {
    expect(isBlankFigmaPicture({ base64: null })).toBe(true);
    expect(isBlankFigmaPicture({ base64: '' })).toBe(true);
  });

  it('calls a one-color picture blank, since it compresses to a few hundred bytes', () => {
    expect(isBlankFigmaPicture({ base64: pictureOf({ bytes: 400 }) })).toBe(true);
  });

  it('calls data that is not a png blank', () => {
    expect(isBlankFigmaPicture({ base64: 'A'.repeat(20_000) })).toBe(true);
  });

  it('keeps a picture with real content', () => {
    expect(isBlankFigmaPicture({ base64: pictureOf({ bytes: 40_000 }) })).toBe(false);
  });
});
