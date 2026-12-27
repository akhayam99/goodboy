import { MARKER_NAMES } from '../context/markerNames';

type Params = {
  readonly text: string;
};

const NAMES = [
  ...MARKER_NAMES.block,
  ...MARKER_NAMES.self,
  ...MARKER_NAMES.colon,
  ...MARKER_NAMES.other,
].join('|');
const ANGLE = String.raw`(?:\\?<|&lt;)`;
const LOWERCASE_TAG = /<<(?=\/?[a-z])/g;
const LOOSE_TAG = new RegExp(
  String.raw`(${ANGLE})(?=${ANGLE}[ \t]{0,8}\/?(?:${NAMES})(?![\w-]))`,
  'gi',
);

export const defuseMarkers = ({ text }: Params): string =>
  text.replace(LOWERCASE_TAG, '< <').replace(LOOSE_TAG, '$1 ');
