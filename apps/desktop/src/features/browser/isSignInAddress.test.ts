import { describe, expect, it } from 'vitest';
import { isSignInAddress } from './isSignInAddress';

describe('isSignInAddress', () => {
  it.each([
    'https://login.acme.example/',
    'https://acme.example/users/sign-in?next=/orders',
    'https://acme.example/Login',
    'https://accounts.google.com/v3/identifier',
    'https://northwind.okta.com/app',
  ])('reads %s as a sign-in page', (url) => {
    expect(isSignInAddress({ url })).toBe(true);
  });

  it.each([
    'https://search.example/results?q=login',
    'https://search.example/results?q=sign+in#/login',
    'https://acme.example/login-history',
    'https://notokta.com/',
    'https://acme.example/orders',
    'https://acme.example/authorize?client_id=ledger-core&redirect_uri=one',
    'file:///work/harborline/login',
    '',
  ])('reads %s as any other page', (url) => {
    expect(isSignInAddress({ url })).toBe(false);
  });
});
