import { AppWindow, Bell, Cloud, History, Plug, Smartphone } from '../generated/icons';
import type { FilmProject } from './FilmProject';

export const FILM_PROJECTS: Readonly<Record<string, FilmProject>> = {
  web: { id: 'web', name: 'web-app', stack: 'Next.js', Glyph: AppWindow },
  pay: { id: 'pay', name: 'api', stack: 'Python', Glyph: Plug },
  infra: { id: 'infra', name: 'infra', stack: 'Terraform', Glyph: Cloud },
  mobile: { id: 'mobile', name: 'mobile', stack: 'React Native', Glyph: Smartphone },
  notify: { id: 'notify', name: 'notify-relay', stack: 'Node', Glyph: Bell },
  legacy: { id: 'legacy', name: 'api-legacy', stack: 'Ruby', Glyph: History },
};
