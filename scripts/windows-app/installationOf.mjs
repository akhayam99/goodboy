import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { factsOf } from './factsOf.mjs';

const UNINSTALLER = 'uninstall.exe';
const ENTRIES = String.raw`foreach ($root in 'HKCU:', 'HKLM:') {
  Get-ItemProperty "$root\Software\Microsoft\Windows\CurrentVersion\Uninstall\*" -ErrorAction SilentlyContinue |
    Where-Object { $_.PSObject.Properties['DisplayName'] -and $_.DisplayName -eq $env:APP_NAME } |
    ForEach-Object {
      [pscustomobject]@{ root = $root; folder = $_.InstallLocation; version = $_.DisplayVersion }
    }
}`;

export const installationOf = ({ name }) => {
  const [entry, ...others] = factsOf({ script: ENTRIES, env: { APP_NAME: name } });
  if (entry === undefined) {
    return null;
  }
  const folder = entry.folder.replaceAll('"', '');
  const files = existsSync(folder) ? readdirSync(folder) : [];
  const app = files.find((file) => file.endsWith('.exe') && file !== UNINSTALLER);
  return {
    folder,
    files,
    version: entry.version,
    isForOnePerson: entry.root === 'HKCU:' && others.length === 0,
    app: app === undefined ? null : join(folder, app),
    uninstaller: join(folder, UNINSTALLER),
  };
};
