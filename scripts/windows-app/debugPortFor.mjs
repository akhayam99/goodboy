import { factsOf } from './factsOf.mjs';

const KEY = String.raw`HKLM:\Software\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments`;
const OPEN = `& {
  New-Item -Force '${KEY}' | Out-Null
  Set-ItemProperty '${KEY}' $env:APP_EXE "--remote-debugging-port=$env:APP_PORT"
}`;
const CLOSE = `& { Remove-ItemProperty '${KEY}' $env:APP_EXE }`;

export const debugPortFor = ({ exe, port }) => {
  const env = { APP_EXE: exe, APP_PORT: String(port) };
  factsOf({ script: OPEN, env });
  return { close: () => factsOf({ script: CLOSE, env }) };
};
