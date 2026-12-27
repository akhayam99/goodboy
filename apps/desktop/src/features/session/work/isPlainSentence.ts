type Params = {
  readonly text: string;
};

const COMMIT_ID = /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/;
const ADDRESS = /https?:\/\/\S/;
const PATH_PART = /^[\w@.-]*$/;
const PATH_SIGN = /[\d._-]/;
const AROUND_PATH = /^[("'`[]+|[)"'`\],;:!?.]+$/g;

const hasPath = ({ text }: Params): boolean =>
  text.split(/\s/).some((token) => {
    const parts = token.replace(AROUND_PATH, '').split('/');
    return (
      parts.length > 1 &&
      parts.every((part) => PATH_PART.test(part)) &&
      (parts.length > 2 || parts.some((part) => PATH_SIGN.test(part)))
    );
  });

const hasCommand = ({ text }: Params): boolean =>
  text.split('`').some((part, index) => index % 2 === 1 && /\s/.test(part));

export const isPlainSentence = ({ text }: Params): boolean =>
  !text.endsWith(':') &&
  !COMMIT_ID.test(text) &&
  !ADDRESS.test(text) &&
  !hasPath({ text }) &&
  !hasCommand({ text });
