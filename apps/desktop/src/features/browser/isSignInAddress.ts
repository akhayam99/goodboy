import { siteHostOf } from './siteHostOf';

type Params = {
  readonly url: string;
};

const SIGN_IN_HOSTS: ReadonlyArray<string> = [
  'accounts.google.com',
  'login.microsoftonline.com',
  'login.live.com',
  'appleid.apple.com',
  'id.atlassian.com',
  'login.yahoo.com',
  'signin.aws.amazon.com',
  'login.salesforce.com',
  'okta.com',
  'auth0.com',
  'onelogin.com',
  'login.gov',
];

const SIGN_IN_NAMES: ReadonlySet<string> = new Set([
  'login',
  'log-in',
  'signin',
  'sign-in',
  'sign_in',
  'sso',
  'two-factor',
  'two_factor',
  '2fa',
  'mfa',
  'otp',
]);

export const isSignInAddress = ({ url }: Params): boolean => {
  const host = siteHostOf({ url });
  if (host === null) {
    return false;
  }
  if (SIGN_IN_HOSTS.some((listed) => host === listed || host.endsWith(`.${listed}`))) {
    return true;
  }
  const names = [host.split('.')[0] ?? '', ...new URL(url).pathname.toLowerCase().split('/')];
  return names.some((name) => SIGN_IN_NAMES.has(name));
};
