import { Marked, type Tokens } from 'marked';
import { docImageSize } from './docImageSize';
import { escapeHtml } from './escapeHtml';
import { siteHref } from './siteHref';
import { stripComments } from './stripComments';
import { themePictures } from './themePictures';

type Params = {
  readonly source: string;
  readonly directory: string;
};

const githubSlug = (text: string) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^\w\- ]+/g, '')
    .replace(/\s+/g, '-');

export const renderMarkdown = ({ source, directory }: Params) => {
  const slugs = new Map<string, number>();
  const uniqueSlug = (text: string) => {
    const base = githubSlug(text);
    const seen = slugs.get(base) ?? 0;
    slugs.set(base, seen + 1);
    return seen === 0 ? base : `${base}-${seen}`;
  };
  const marked = new Marked({
    gfm: true,
    walkTokens: (token) => {
      if (token.type === 'link') {
        const link = token as Tokens.Link;
        link.href = siteHref({ href: link.href, directory });
      }
    },
    renderer: {
      heading({ tokens, depth, text }) {
        const level = Math.min(6, Math.max(2, depth - 1));
        return `<h${level} id="${uniqueSlug(text)}">${this.parser.parseInline(tokens)}</h${level}>\n`;
      },
      html({ text }) {
        return themePictures({ html: text, sizeOf: docImageSize });
      },
      image({ href, title, text }) {
        const titleAttribute =
          title === null || title === undefined ? '' : ` title="${escapeHtml(title)}"`;
        const size = docImageSize({ src: href });
        const sizeAttributes =
          size === null ? '' : ` width="${size.width}" height="${size.height}"`;
        return `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}"${titleAttribute}${sizeAttributes} loading="lazy" decoding="async">`;
      },
    },
  });
  return marked.parse(stripComments({ source }), { async: false });
};
