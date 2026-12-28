import { describe, expect, it } from 'vitest';
import { registrableDomainOf } from './registrableDomainOf';

describe('the part of a domain one owner holds', () => {
  it.each([
    ['mail.acme.example', 'acme.example'],
    ['news.northwind.co.uk', 'northwind.co.uk'],
    ['www.northwind.edu.au', 'northwind.edu.au'],
    ['northwind.github.io', 'northwind.github.io'],
    ['a.cascadia.vercel.app', 'cascadia.vercel.app'],
    ['github.io', 'github.io'],
    ['sites.google.com', 'sites.google.com'],
    ['mail.google.com', 'google.com'],
    ['acme.s3.amazonaws.com', 'acme.s3.amazonaws.com'],
    ['s3.amazonaws.com', 's3.amazonaws.com'],
    ['northwind.s3.eu-west-1.amazonaws.com', 'northwind.s3.eu-west-1.amazonaws.com'],
    ['a.northwind.s3.eu-west-1.amazonaws.com', 'northwind.s3.eu-west-1.amazonaws.com'],
    ['northwind.s3-eu-west-1.amazonaws.com', 'northwind.s3-eu-west-1.amazonaws.com'],
    ['acme.s3-website.eu-south-1.amazonaws.com', 'acme.s3-website.eu-south-1.amazonaws.com'],
    ['acme.s3-website-us-east-1.amazonaws.com', 'acme.s3-website-us-east-1.amazonaws.com'],
    ['acme.s3.dualstack.eu-west-1.amazonaws.com', 'acme.s3.dualstack.eu-west-1.amazonaws.com'],
    ['acme.s3.us-gov-west-1.amazonaws.com', 'acme.s3.us-gov-west-1.amazonaws.com'],
    ['acme.s3-accelerate.amazonaws.com', 'acme.s3-accelerate.amazonaws.com'],
    ['acme.s3.cn-north-1.amazonaws.com.cn', 'acme.s3.cn-north-1.amazonaws.com.cn'],
    ['s3.eu-west-1.amazonaws.com', 's3.eu-west-1.amazonaws.com'],
    ['nots3.eu-west-1.amazonaws.com', 'eu-west-1.amazonaws.com'],
  ])('reads %s as %s', (domain, owner) => {
    expect(registrableDomainOf({ domain })).toBe(owner);
  });
});
