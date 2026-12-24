import { siteHostOf } from './siteHostOf';

type Params = {
  readonly url: string;
};

type NamesParams = {
  readonly names: ReadonlySet<string>;
};

type FragmentParams = {
  readonly fragment: string;
};

const SIGN_IN_STEPS: ReadonlyArray<ReadonlyArray<string>> = [
  ['response_type'],
  ['client_id', 'redirect_uri'],
  ['client_id', 'request_uri'],
  ['code', 'state'],
  ['id_token'],
  ['access_token'],
  ['SAMLRequest'],
  ['SAMLResponse'],
  ['RelayState'],
];

const isSignInStep = ({ names }: NamesParams): boolean =>
  SIGN_IN_STEPS.some((step) => step.every((name) => names.has(name)));

const fragmentNamesOf = ({ fragment }: FragmentParams): ReadonlySet<string> =>
  new Set(
    fragment
      .replace('#', '')
      .replaceAll('?', '&')
      .split('&')
      .filter((part) => part.includes('='))
      .map((part) => part.slice(0, part.indexOf('='))),
  );

export const outsideAddressOf = ({ url }: Params): string | null => {
  if (siteHostOf({ url }) === null) {
    return null;
  }
  const parsed = new URL(url);
  if (
    isSignInStep({ names: new Set(parsed.searchParams.keys()) }) ||
    isSignInStep({ names: fragmentNamesOf({ fragment: parsed.hash }) })
  ) {
    return null;
  }
  return url;
};
