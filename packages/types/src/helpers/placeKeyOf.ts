type Params = {
  readonly path: string;
};

const WINDOWS_ROOT = /^(?:[a-z]:[\\/]|\\\\|\/\/\?\/)/i;
const VERBATIM_SHARE = /^[\\/]{2}\?[\\/]unc[\\/]/i;
const VERBATIM = /^[\\/]{2}\?[\\/]/;

const withoutEnd = ({ path }: Params): string => {
  let end = path.length;
  while (end > 1 && path.charAt(end - 1) === '/') {
    end -= 1;
  }
  return path.slice(0, end);
};

export const placeKeyOf = ({ path }: Params): string => {
  if (!WINDOWS_ROOT.test(path)) {
    return withoutEnd({ path });
  }
  const plain = path
    .replace(VERBATIM_SHARE, '//')
    .replace(VERBATIM, '')
    .replaceAll('\\', '/')
    .toLowerCase();
  const segments = plain.split('/').filter((segment) => segment !== '' && segment !== '.');
  return `${plain.startsWith('//') ? '//' : ''}${segments.join('/')}`;
};
