export type KnownSite = {
  readonly url: string;
  readonly names: ReadonlyArray<string>;
  readonly searchUrl?: string;
};

export const KNOWN_SITES: ReadonlyArray<KnownSite> = [
  {
    url: 'https://www.youtube.com/',
    names: ['youtube', 'you tube'],
    searchUrl: 'https://www.youtube.com/results?search_query=',
  },
  { url: 'https://www.figma.com/', names: ['figma'] },
  {
    url: 'https://github.com/',
    names: ['github', 'git hub'],
    searchUrl: 'https://github.com/search?q=',
  },
  { url: 'https://gitlab.com/', names: ['gitlab', 'git lab'] },
  { url: 'https://bitbucket.org/', names: ['bitbucket', 'bit bucket'] },
  { url: 'https://linear.app/', names: ['linear'] },
  { url: 'https://www.notion.com/', names: ['notion'] },
  { url: 'https://slack.com/', names: ['slack'] },
  {
    url: 'https://www.google.com/',
    names: ['google'],
    searchUrl: 'https://www.google.com/search?q=',
  },
  { url: 'https://mail.google.com/', names: ['gmail', 'google mail'] },
  { url: 'https://drive.google.com/', names: ['google drive'] },
  { url: 'https://calendar.google.com/', names: ['google calendar'] },
  { url: 'https://meet.google.com/', names: ['google meet'] },
  {
    url: 'https://maps.google.com/',
    names: ['google maps'],
    searchUrl: 'https://www.google.com/maps/search/?api=1&query=',
  },
  {
    url: 'https://stackoverflow.com/',
    names: ['stackoverflow', 'stack overflow'],
    searchUrl: 'https://stackoverflow.com/search?q=',
  },
  {
    url: 'https://developer.mozilla.org/',
    names: ['mdn'],
    searchUrl: 'https://developer.mozilla.org/en-US/search?q=',
  },
  { url: 'https://www.npmjs.com/', names: ['npm'], searchUrl: 'https://www.npmjs.com/search?q=' },
  { url: 'https://vercel.com/', names: ['vercel'] },
  { url: 'https://www.netlify.com/', names: ['netlify'] },
  { url: 'https://sentry.io/', names: ['sentry'] },
  { url: 'https://stripe.com/', names: ['stripe'] },
  { url: 'https://supabase.com/', names: ['supabase'] },
  { url: 'https://www.cloudflare.com/', names: ['cloudflare', 'cloud flare'] },
  {
    url: 'https://hub.docker.com/',
    names: ['docker hub'],
    searchUrl: 'https://hub.docker.com/search?q=',
  },
  { url: 'https://trello.com/', names: ['trello'] },
  { url: 'https://asana.com/', names: ['asana'] },
  { url: 'https://miro.com/', names: ['miro'] },
  { url: 'https://www.canva.com/', names: ['canva'] },
  {
    url: 'https://dribbble.com/',
    names: ['dribbble', 'dribble'],
    searchUrl: 'https://dribbble.com/search/',
  },
  { url: 'https://chatgpt.com/', names: ['chatgpt', 'chat gpt'] },
  { url: 'https://www.linkedin.com/', names: ['linkedin', 'linked in'] },
  {
    url: 'https://www.reddit.com/',
    names: ['reddit'],
    searchUrl: 'https://www.reddit.com/search/?q=',
  },
  { url: 'https://news.ycombinator.com/', names: ['hacker news'] },
  {
    url: 'https://www.wikipedia.org/',
    names: ['wikipedia'],
    searchUrl: 'https://en.wikipedia.org/w/index.php?search=',
  },
  { url: 'https://www.amazon.com/', names: ['amazon'], searchUrl: 'https://www.amazon.com/s?k=' },
  { url: 'https://www.netflix.com/', names: ['netflix'] },
  {
    url: 'https://open.spotify.com/',
    names: ['spotify'],
    searchUrl: 'https://open.spotify.com/search/',
  },
  { url: 'https://web.whatsapp.com/', names: ['whatsapp'] },
];
