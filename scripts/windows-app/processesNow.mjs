import { factsOf } from './factsOf.mjs';

const PROCESSES = `Get-CimInstance Win32_Process | ForEach-Object {
  [pscustomobject]@{ id = $_.ProcessId; parent = $_.ParentProcessId; name = $_.Name }
}`;

export const processesNow = () => factsOf({ script: PROCESSES });
