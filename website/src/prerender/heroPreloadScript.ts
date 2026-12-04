export type HeroPreloadSource = {
  readonly href: string;
  readonly srcset: string;
};

type Params = {
  readonly sources: Readonly<Record<string, HeroPreloadSource>>;
  readonly sizes: string;
};

export const heroPreloadScript = ({ sources, sizes }: Params) => {
  const body = [
    `var s=${JSON.stringify(sources)};`,
    `var c=s[document.documentElement.getAttribute('data-theme')];`,
    `if(!c)return;`,
    `var l=document.createElement('link');`,
    `l.rel='preload';l.as='image';l.href=c.href;l.setAttribute('imagesrcset',c.srcset);`,
    `l.setAttribute('imagesizes',${JSON.stringify(sizes)});`,
    `l.setAttribute('fetchpriority','high');`,
    `document.head.appendChild(l);`,
  ].join('');
  return `<script>(function(){${body}})();</script>`;
};
