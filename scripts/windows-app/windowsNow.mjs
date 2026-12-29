import { factsOf } from './factsOf.mjs';

const WINDOWS = `Get-Process | Where-Object { $_.MainWindowHandle -ne 0 } | ForEach-Object {
  [pscustomobject]@{ id = $_.Id; name = $_.ProcessName; title = $_.MainWindowTitle }
}`;

export const windowsNow = () => factsOf({ script: WINDOWS });
