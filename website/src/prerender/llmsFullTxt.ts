import type { ADE_GUIDE } from '../pages/content/adeGuide';
import type {
  Guide,
  GuideFaq,
  GuideLink,
  GuideSection,
  GuideStep,
  GuideTable,
} from '../pages/content/Guide';
import type { FeatureDoc } from './FEATURE_DOCS';

type DocHrefParams = {
  readonly href: string;
};

type DocHref = (params: DocHrefParams) => string;

type Params = {
  readonly origin: string;
  readonly adePath: string;
  readonly docPath: (area: string) => string;
  readonly docHref: DocHref;
  readonly guides: readonly Guide[];
  readonly ade: typeof ADE_GUIDE;
  readonly docs: readonly FeatureDoc[];
};

type HeadParams = {
  readonly origin: string;
  readonly title: string;
  readonly path: string;
  readonly updated?: string;
};

type LinksParams = {
  readonly origin: string;
  readonly links: readonly GuideLink[] | undefined;
};

type CommandParams = {
  readonly command: string | undefined;
};

type StepsParams = {
  readonly steps: readonly GuideStep[] | undefined;
};

type SectionParams = {
  readonly origin: string;
  readonly section: GuideSection;
};

type TableParams = {
  readonly table: GuideTable | undefined;
};

type FaqParams = {
  readonly faq: GuideFaq | undefined;
};

type GuideParams = {
  readonly origin: string;
  readonly guide: Guide;
};

type AdeParams = {
  readonly origin: string;
  readonly adePath: string;
  readonly ade: typeof ADE_GUIDE;
};

type DocParams = {
  readonly origin: string;
  readonly docPath: (area: string) => string;
  readonly docHref: DocHref;
  readonly doc: FeatureDoc;
};

type LinkParams = {
  readonly text: string;
  readonly pageUrl: string;
  readonly docHref: DocHref;
};

const MARKDOWN_LINK = /(!?\[[^\]\n]*\])\(([^()\s]+)\)/g;

const absoluteLinks = ({ text, pageUrl, docHref }: LinkParams) =>
  text.replace(MARKDOWN_LINK, (_, label: string, href: string) =>
    href.startsWith('#') ? `${label}(${pageUrl}${href})` : `${label}(${docHref({ href })})`,
  );

type UrlParams = {
  readonly origin: string;
  readonly path: string;
};

const urlOf = ({ origin, path }: UrlParams) => (path.startsWith('/') ? `${origin}${path}` : path);

const head = ({ origin, title, path, updated }: HeadParams) => [
  `# ${title}`,
  '',
  `URL: ${urlOf({ origin, path })}`,
  ...(updated === undefined ? [] : [`Updated: ${updated}`]),
  '',
];

const linkLines = ({ origin, links }: LinksParams) =>
  links === undefined || links.length === 0
    ? []
    : [...links.map((link) => `- [${link.label}](${urlOf({ origin, path: link.href })})`), ''];

const commandLines = ({ command }: CommandParams) => {
  if (command === undefined) {
    return [];
  }
  if (!command.includes('\n')) {
    return [`   \`${command}\``];
  }
  return [
    '   ```',
    ...command.split('\n').map((line) => (line === '' ? '' : `   ${line}`)),
    '   ```',
  ];
};

const stepLines = ({ steps }: StepsParams) =>
  steps === undefined || steps.length === 0
    ? []
    : [
        ...steps.flatMap((step, index) => [
          `${index + 1}. ${step.text}`,
          ...commandLines({ command: step.command }),
        ]),
        '',
      ];

const tableLines = ({ table }: TableParams) =>
  table === undefined
    ? []
    : table.rows.flatMap((row) => [
        `### ${row.label}`,
        '',
        ...table.columns.map((column, index) => `- ${column}: ${row.cells[index]}`),
        '',
      ]);

const sectionLines = ({ origin, section }: SectionParams) => [
  `## ${section.heading}`,
  '',
  ...section.paragraphs.flatMap((paragraph) => [paragraph, '']),
  ...tableLines({ table: section.table }),
  ...stepLines({ steps: section.steps }),
  ...(section.items ?? []).flatMap((item) => [
    `### ${item.title}`,
    '',
    ...item.paragraphs.flatMap((paragraph) => [paragraph, '']),
    ...linkLines({ origin, links: item.links }),
  ]),
  ...linkLines({ origin, links: section.links }),
];

const faqLines = ({ faq }: FaqParams) =>
  faq === undefined
    ? []
    : [
        `## ${faq.heading}`,
        '',
        ...faq.items.flatMap((item) => [`### ${item.question}`, '', item.answer, '']),
      ];

const guideLines = ({ origin, guide }: GuideParams) => [
  ...head({ origin, title: guide.title, path: guide.path, updated: guide.updated }),
  guide.definition,
  '',
  ...guide.sections.flatMap((section) => sectionLines({ origin, section })),
  ...faqLines({ faq: guide.faq }),
];

const adeLines = ({ origin, adePath, ade }: AdeParams) => [
  ...head({ origin, title: ade.title, path: adePath, updated: ade.updated }),
  ade.definition,
  '',
  `## ${ade.names.heading}`,
  '',
  ade.names.text,
  '',
  `## ${ade.compare.heading}`,
  '',
  ade.compare.intro,
  '',
  ...ade.compare.rows.flatMap((row) => [
    `### ${row.label}`,
    '',
    `- ${ade.compare.columns[0]}: ${row.ide}`,
    `- ${ade.compare.columns[1]}: ${row.terminal}`,
    `- ${ade.compare.columns[2]}: ${row.ade}`,
    '',
  ]),
  `## ${ade.jobs.heading}`,
  '',
  ade.jobs.intro,
  '',
  ...ade.jobs.items.flatMap((job) => [
    `### ${job.title}`,
    '',
    `Need: ${job.need}`,
    '',
    job.how,
    '',
    ...linkLines({ origin, links: job.links }),
  ]),
  `## ${ade.choose.heading}`,
  '',
  ade.choose.intro,
  '',
  ...ade.choose.items.flatMap((item) => [`### ${item.question}`, '', item.answer, '']),
  ...faqLines({ faq: ade.faq }),
];

const docLines = ({ origin, docPath, docHref, doc }: DocParams) => {
  const pageUrl = `${origin}${docPath(doc.area)}`;
  return [
    ...head({ origin, title: doc.title, path: docPath(doc.area) }),
    ...(doc.intro === '' ? [] : [absoluteLinks({ text: doc.intro, pageUrl, docHref }), '']),
    absoluteLinks({ text: doc.body, pageUrl, docHref }),
    '',
  ];
};

export const llmsFullTxt = ({ origin, adePath, docPath, docHref, guides, ade, docs }: Params) =>
  `${[
    '# Goodboy, full text',
    '',
    `> The full text of the guides and docs at ${origin}, for reading in one pass. The page list is at ${origin}/llms.txt.`,
    '',
    ...adeLines({ origin, adePath, ade }),
    ...guides.flatMap((guide) => guideLines({ origin, guide })),
    ...docs.flatMap((doc) => docLines({ origin, docPath, docHref, doc })),
  ]
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd()}\n`;
