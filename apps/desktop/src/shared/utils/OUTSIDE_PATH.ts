import { FILE_NAME } from './maskSecrets/FILE_NAME';

const SIGN = '[^\\s"\'`<>()]';
const HOME = String.raw`(?:~|\$HOME|\/Users)\/|\/home\/[^\s/"'\x60<>()]{1,64}\/|[A-Za-z]:\\`;
const OTHER = String.raw`\/(?:Applications|Library|System|Volumes|data|etc|mnt|opt|proc|root|run|srv|tmp|usr|var)\/|\/private\/(?:etc|tmp|var)\/|\/app\/(?=${SIGN}{0,400}\.[A-Za-z])|(?:\.\.\/){2,}`;
const LINE = String.raw`(?::\d{1,7}){0,2}`;
const FILE_END = String.raw`\.[A-Za-z][A-Za-z0-9]{0,7}`;
const KNOWN_END = FILE_NAME.source.replace(/\$$/, '');
const SPACE = String.raw`(?<![.,;:!?])(?<!${FILE_END}${LINE}) `;
const LAST = String.raw`(?:${SIGN}{0,80}[\\/]${SIGN}{0,80}${FILE_END}|${SIGN}{1,80}${KNOWN_END})${LINE}(?![\p{L}\p{N}_/\\-])`;
const SPACED_END = String.raw`(?:(?:${SPACE}[\p{Lu}\p{N}]${SIGN}{0,80}){0,4}?${SPACE}${LAST})?`;

export const OUTSIDE_PATH = new RegExp(
  String.raw`(?<![\p{L}\p{N}_.~/-])(?:(?:${HOME})${SIGN}{0,400}${SPACED_END}|(?:${OTHER})${SIGN}{0,400})`,
  'gu',
);
