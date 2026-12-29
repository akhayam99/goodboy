const MAX_PATH_LENGTH = 400;

const FILE_NAME_RE = /^[^\s]+\.[A-Za-z][A-Za-z0-9]{0,7}(?::\d+(?:[-:]\d+)?)?$/;

type Params = {
  readonly text: string;
};

export const pathSegmentsOf = ({ text }: Params): ReadonlyArray<string> | null => {
  if (text.length > MAX_PATH_LENGTH || !text.includes('/') || text.includes('//')) {
    return null;
  }
  const segments = text.split('/');
  const isUnbroken = segments.every((segment, index) => index === 0 || segment !== '');
  if (!isUnbroken || /\s/.test(text)) {
    return null;
  }
  return FILE_NAME_RE.test(segments[segments.length - 1] ?? '') ? segments : null;
};
