import { describe, expect, it } from 'vitest';
import { outsideAddressOf } from './outsideAddressOf';

const PLACES: ReadonlyArray<readonly [string, string]> = [
  ['a plain page', 'https://harborline.dev/checkout'],
  ['a local app page', 'http://localhost:5173/checkout?tab=tax#total'],
  ['a filter named state', 'https://harborline.dev/issues?state=open'],
  ['a lone code', 'https://harborline.dev/coupons?code=SPRING'],
  ['a lone client id', 'https://harborline.dev/apps?client_id=ledger-core'],
  [
    'a sign-in door with a return address',
    'https://harborline.dev/login?return_to=https%3A%2F%2Fid.northwind.dev%2Fauthorize%3Fclient_id%3Da%26redirect_uri%3Db',
  ],
  ['a heading named like a token', 'https://docs.northwind.dev/oauth#access_token'],
  ['a filter in a hash route', 'https://harborline.dev/#/issues?state=open'],
];

const TURNS: ReadonlyArray<readonly [string, string]> = [
  ['a response type', 'https://id.northwind.dev/authorize?response_type=code'],
  [
    'a client with a redirect',
    'https://id.northwind.dev/authorize?client_id=ledger-core&redirect_uri=https%3A%2F%2Fharborline.dev',
  ],
  [
    'a pushed request',
    'https://id.northwind.dev/authorize?client_id=ledger-core&request_uri=urn%3Aone',
  ],
  ['a code with its state', 'https://harborline.dev/callback?code=one&state=two'],
  ['a code with its state in a hash route', 'https://harborline.dev/#/callback?code=one&state=two'],
  ['an id token in the query', 'https://harborline.dev/callback?id_token=one'],
  ['an access token in the fragment', 'https://harborline.dev/callback#access_token=one'],
  ['a later token in the fragment', 'https://harborline.dev/callback#expires_in=60&id_token=one'],
  ['a SAML request', 'https://id.northwind.dev/sso?SAMLRequest=one'],
  ['a SAML response', 'https://harborline.dev/acs?SAMLResponse=one'],
  ['a SAML relay state', 'https://harborline.dev/acs?RelayState=one'],
];

const NO_ADDRESS: ReadonlyArray<readonly [string, string]> = [
  ['no address', ''],
  ['an address that does not parse', 'harborline dev'],
  ['a local file', 'file:///work/harborline/plan.html'],
];

describe('outsideAddressOf', () => {
  it.each(PLACES)('answers the address itself for %s', (_name, url) => {
    expect(outsideAddressOf({ url })).toBe(url);
  });

  it.each(TURNS)('answers nothing for %s', (_name, url) => {
    expect(outsideAddressOf({ url })).toBeNull();
  });

  it.each(NO_ADDRESS)('answers nothing for %s', (_name, url) => {
    expect(outsideAddressOf({ url })).toBeNull();
  });
});
