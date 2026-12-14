type Params = {
  readonly base64: string | null;
};

const MIN_PICTURE_BYTES = 3_000;
const PNG_SIGNATURE = 'iVBORw0KGgo';

export const isBlankFigmaPicture = ({ base64 }: Params): boolean => {
  if (base64 === null || base64 === '') {
    return true;
  }
  if (!base64.startsWith(PNG_SIGNATURE)) {
    return true;
  }
  return Math.floor((base64.length * 3) / 4) < MIN_PICTURE_BYTES;
};
