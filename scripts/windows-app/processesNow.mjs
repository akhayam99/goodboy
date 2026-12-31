import { factsOf } from './factsOf.mjs';

const PROCESSES = `Get-CimInstance Win32_Process | ForEach-Object {
  $started = if ($_.CreationDate) { ([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds() } else { 0 }
  [pscustomobject]@{ id = $_.ProcessId; parent = $_.ParentProcessId; name = $_.Name; started = $started }
}`;

export const processesNow = () => factsOf({ script: PROCESSES });
