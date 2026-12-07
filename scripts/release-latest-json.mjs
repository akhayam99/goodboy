import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const WINDOWS_KEYS = ['windows-x86_64', 'windows-x86_64-nsis'];
const DARWIN_PREFIX = 'darwin-';

const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

export const mergeWindowsUpdate = ({ manifest, signature, url, version }) => {
  if (!isRecord(manifest) || !isRecord(manifest.platforms)) {
    throw new Error('manifest_without_platforms');
  }
  const darwinKeys = Object.keys(manifest.platforms).filter((key) => key.startsWith(DARWIN_PREFIX));
  if (darwinKeys.length === 0) {
    throw new Error('manifest_without_darwin');
  }
  if (version !== undefined && manifest.version !== version) {
    throw new Error('manifest_version_mismatch');
  }
  const trimmed = signature.trim();
  if (trimmed === '') {
    throw new Error('empty_signature');
  }
  if (!url.startsWith('https://')) {
    throw new Error('url_not_https');
  }
  const entry = { signature: trimmed, url };
  const windows = Object.fromEntries(WINDOWS_KEYS.map((key) => [key, entry]));
  return { ...manifest, platforms: { ...manifest.platforms, ...windows } };
};

const main = () => {
  const [manifestPath, signaturePath, url, version] = process.argv.slice(2);
  if (manifestPath === undefined || signaturePath === undefined || url === undefined) {
    console.error(
      '::error::usage: release-latest-json.mjs <latest.json> <installer.sig> <url> [version]',
    );
    process.exitCode = 1;
    return;
  }
  const merged = mergeWindowsUpdate({
    manifest: JSON.parse(readFileSync(manifestPath, 'utf8')),
    signature: readFileSync(signaturePath, 'utf8'),
    url,
    version,
  });
  process.stdout.write(`${JSON.stringify(merged, null, 2)}\n`);
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main();
}
