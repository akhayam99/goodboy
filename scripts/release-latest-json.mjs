const WINDOWS_KEYS = ['windows-x86_64', 'windows-x86_64-nsis'];
const DARWIN_PREFIX = 'darwin-';
const SIGNATURE_START = 'untrusted comment:';

const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

const isWebAddress = (value) =>
  typeof value === 'string' && URL.canParse(value) && new URL(value).protocol === 'https:';

const isSignature = (value) =>
  typeof value === 'string' &&
  /^[A-Za-z0-9+/]+={0,2}$/.test(value) &&
  Buffer.from(value, 'base64').toString('utf8').startsWith(SIGNATURE_START);

const assertEntry = ({ key, entry }) => {
  if (!isRecord(entry) || !isWebAddress(entry.url) || !isSignature(entry.signature)) {
    throw new Error(`the update entry of ${key} is not whole`);
  }
};

export const hasWindowsUpdate = ({ manifest }) =>
  Object.keys(manifest.platforms ?? {}).some((key) => WINDOWS_KEYS.includes(key));

export const withoutWindowsUpdate = ({ manifest }) => ({
  ...manifest,
  platforms: Object.fromEntries(
    Object.entries(manifest.platforms ?? {}).filter(([key]) => !WINDOWS_KEYS.includes(key)),
  ),
});

export const mergeWindowsUpdate = ({ manifest, signature, url, version }) => {
  if (!isRecord(manifest) || !isRecord(manifest.platforms)) {
    throw new Error('the update list names no platforms');
  }
  if (manifest.version !== version) {
    throw new Error(`the update list is for ${manifest.version}, not for ${version}`);
  }
  if (!Object.keys(manifest.platforms).some((key) => key.startsWith(DARWIN_PREFIX))) {
    throw new Error('the update list has lost its Mac entries');
  }
  const entry = { signature: signature.trim(), url };
  const platforms = {
    ...manifest.platforms,
    ...Object.fromEntries(WINDOWS_KEYS.map((key) => [key, entry])),
  };
  for (const [key, value] of Object.entries(platforms)) {
    assertEntry({ key, entry: value });
  }
  return { ...manifest, platforms };
};
