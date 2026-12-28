import { registrableDomainOf } from './registrableDomainOf';
import { webAddressOf } from './webAddressOf';

type Params = {
  readonly text: string;
  readonly isAnywhere: boolean;
};

const MAX_TEXT = 4_000;
const AT_START = /^\s{0,9}(?:https?:[/\\]{1,4}|[/\\]{2,4})([^\s/\\?#]{1,253})/i;
const ANYWHERE = /https?:[/\\]{1,4}([^\s/\\?#]{1,253})/i;

export const innerSiteOf = ({ text, isAnywhere }: Params): string | null => {
  const found = (isAnywhere ? ANYWHERE : AT_START).exec(text.slice(0, MAX_TEXT))?.[1];
  const inner = found === undefined ? null : webAddressOf({ text: `https://${found}` });
  return inner === null ? null : registrableDomainOf({ domain: inner.hostname });
};
