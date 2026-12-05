import type { FilmPr } from './FilmPr';

export const FILM_PRS: readonly FilmPr[] = [
  {
    lane: 'web',
    repo: 'web-app',
    stack: 'Next.js',
    branch: 'hbl-412/badge',
    number: '#482',
    title: 'Show the refund status badge',
    changes: 4,
  },
  {
    lane: 'pay',
    repo: 'api',
    stack: 'Python',
    branch: 'hbl-412/api',
    number: '#217',
    title: 'Expose the refund status',
    changes: 3,
  },
];
