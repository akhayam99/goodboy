import type { MailBrand } from './mailViewTypes';

export const MAIL_BRANDS: ReadonlyArray<MailBrand> = [
  {
    label: 'PayPal',
    names: ['paypal'],
    domains: [
      'paypal.com',
      'paypal.it',
      'paypal.co.uk',
      'paypal.de',
      'paypal.fr',
      'paypal.es',
      'paypal.me',
    ],
  },
  {
    label: 'Amazon',
    names: ['amazon'],
    domains: [
      'amazon.com',
      'amazon.it',
      'amazon.co.uk',
      'amazon.de',
      'amazon.fr',
      'amazon.es',
      'amazon.nl',
      'amazon.ca',
      'amazon.co.jp',
      'amazonaws.com',
    ],
  },
  { label: 'Revolut', names: ['revolut'], domains: ['revolut.com'] },
  { label: 'Apple', names: ['apple'], domains: ['apple.com'] },
  { label: 'Google', names: ['google'], domains: ['google.com', 'google.it', 'youtube.com'] },
  {
    label: 'Microsoft',
    names: ['microsoft'],
    domains: ['microsoft.com', 'microsoftonline.com', 'office.com', 'office365.com'],
  },
  { label: 'Netflix', names: ['netflix'], domains: ['netflix.com'] },
  {
    label: 'Poste Italiane',
    names: ['poste italiane', 'poste', 'postepay'],
    domains: ['poste.it', 'posteitaliane.it', 'postepay.it'],
  },
  {
    label: 'Intesa Sanpaolo',
    names: ['intesa sanpaolo'],
    domains: ['intesasanpaolo.com', 'intesasanpaolo.it'],
  },
  {
    label: 'UniCredit',
    names: ['unicredit'],
    domains: ['unicredit.it', 'unicredit.eu', 'unicreditgroup.eu'],
  },
  { label: 'DHL', names: ['dhl'], domains: ['dhl.com', 'dhl.it', 'dhl.de'] },
  { label: 'UPS', names: ['ups'], domains: ['ups.com'] },
];
