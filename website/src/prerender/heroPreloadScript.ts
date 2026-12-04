export type HeroPreloadSource = {
  readonly href: string;
  readonly srcset: string;
};

type Params = {
  readonly sources: Readonly<Record<string, HeroPreloadSource>>;
  readonly sizes: string;
};

const UNSAFE = /[<>\/\u2028\u2029]/g;

const ESCAPES: Readonly<Record<string, string>> = {
  '<': '\\u003c',
  '>': '\\u003e',
  '/': '\\u002f',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

type JsonParams = {
  readonly value: unknown;
};

const scriptJson = ({ value }: JsonParams) =>
  JSON.stringify(value).replace(UNSAFE, (char) => ESCAPES[char] ?? char);

export const heroPreloadScript = ({ sources, sizes }: Params) => {
  const body = [
    `var s=${scriptJson({ value: sources })};`,
    `var c=s[document.documentElement.getAttribute('data-theme')];`,
    `if(!c)return;`,
    `var l=document.createElement('link');`,
    `l.rel='preload';l.as='image';l.href=c.href;l.setAttribute('imagesrcset',c.srcset);`,
    `l.setAttribute('imagesizes',${scriptJson({ value: sizes })});`,
    `l.setAttribute('fetchpriority','high');`,
    `document.head.appendChild(l);`,
  ].join('');
  return `<script>(function(){${body}})();</script>`;
};
