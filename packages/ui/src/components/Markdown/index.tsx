import { Fragment, memo, useMemo, useRef, type ReactNode } from 'react';
import { cn } from '../../cn';
import { EYEBROW_CLASS, Eyebrow } from '../Eyebrow';
import { COMMENT_IMAGE_CLASS } from '../RemoteImage/imageClass';
import { VideoPoster } from '../VideoPoster';
import { AttachmentMedia } from './AttachmentMedia';
import { DetailsBlock } from './DetailsBlock';
import { renderImage } from './renderImage';
import { ctxStyleForTag, ctxTagLabel } from './ctxTagStyle';
import { InlineLink } from './InlineLink';
import { MarkdownReference } from './MarkdownReference';
import { parseInline, type InlineNode } from './parseInline';
import { type Block } from './parseMarkdown';
import { parseStableMarkdown, type BlockCache } from './parseStableMarkdown';
import { CodeBlockContent } from './CodeBlockContent';
import { CodeBlockFrame } from './CodeBlockFrame';
import { firstMeaningfulLine } from './firstMeaningfulLine';
import { PREVIEW_LINE_CLASS } from './previewLineClass';
import { renderKitPreview } from './renderKitPreview';
import { renderTable } from './renderTable';
import { renderTaskMark } from './renderTaskMark';
import { FoldFrame } from './FoldFrame';
import { FOLDED_ITEM_CLASS } from './foldedItemClass';
import { barMagnitude } from './barMagnitude';
import { isLongPathList } from './isLongPathList';
import type { PathTails } from './pathTailsOf';
import { renderCellCode } from './renderCellCode';
import { withSlashBreaks } from './withSlashBreaks';
import { freshenNode, type FreshTail } from './freshenNode';
import { ICON_SIZE } from '../../iconSize';

type MarkdownVariant = 'document' | 'preview';

type MarkdownProps = {
  readonly text: string;
  readonly className?: string;
  readonly variant?: MarkdownVariant;
  readonly fresh?: FreshTail | undefined;
};

const CHIP_CLASS = `mx-0.5 inline-flex items-center gap-1 rounded-sm px-2 py-0.5 align-baseline ${EYEBROW_CLASS}`;

const INLINE_CODE_CLASS = 'font-mono text-[0.9em] text-foreground wrap-anywhere';

const LIST_SHOWN_WHEN_FOLDED = 6;

type InlineRenderParams = {
  readonly nodes: ReadonlyArray<InlineNode>;
  readonly keyPrefix: string;
  readonly variant: MarkdownVariant;
  readonly tails?: PathTails | undefined;
};

const renderInlineNodes = ({ nodes, keyPrefix, variant, tails }: InlineRenderParams): ReactNode => {
  const out: ReactNode[] = nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    if (node.kind === 'text') {
      return tails === undefined ? (
        node.value
      ) : (
        <Fragment key={key}>{withSlashBreaks({ text: node.value })}</Fragment>
      );
    }
    if (node.kind === 'code') {
      if (tails !== undefined) {
        return renderCellCode({ text: node.value, key, tails });
      }
      return (
        <code key={key} className={INLINE_CODE_CLASS}>
          {withSlashBreaks({ text: node.value, isCode: true })}
        </code>
      );
    }
    if (node.kind === 'chip') {
      const style = ctxStyleForTag({ tag: node.tag });
      const Icon = style.icon;
      return (
        <span
          key={key}
          data-block="chip"
          data-tone={style.label}
          data-color={style.tone}
          data-labelled={node.label !== null ? 'true' : undefined}
          className={cn(CHIP_CLASS, node.label !== null && 'normal-case', style.chipClass)}
        >
          <Icon size={ICON_SIZE.mark} aria-hidden />
          {node.label ?? style.label}
        </span>
      );
    }
    if (node.kind === 'reference') {
      return <MarkdownReference key={key} reference={node.reference} />;
    }
    if (node.kind === 'strong') {
      return (
        <strong key={key} className="font-semibold">
          {renderInlineNodes({ nodes: node.children, keyPrefix: `${key}-b`, variant, tails })}
        </strong>
      );
    }
    if (node.kind === 'em') {
      return (
        <em key={key}>
          {renderInlineNodes({ nodes: node.children, keyPrefix: `${key}-i`, variant, tails })}
        </em>
      );
    }
    if (node.kind === 'del') {
      return (
        <del key={key} className="text-muted-foreground">
          {renderInlineNodes({ nodes: node.children, keyPrefix: `${key}-s`, variant, tails })}
        </del>
      );
    }
    if (node.kind === 'image') {
      return renderImage({ alt: node.alt, url: node.url, key, variant });
    }
    if (node.kind === 'video') {
      return <VideoPoster key={key} url={node.url} />;
    }
    return (
      <InlineLink key={key} url={node.url}>
        {renderInlineNodes({ nodes: node.children, keyPrefix: `${key}-l`, variant, tails })}
      </InlineLink>
    );
  });

  return out.length === 1 ? out[0] : <>{out}</>;
};

const renderInline = (input: string, keyPrefix: string, variant: MarkdownVariant): ReactNode =>
  renderInlineNodes({ nodes: parseInline({ text: input }), keyPrefix, variant });

type InlineLinesParams = {
  readonly input: string;
  readonly keyPrefix: string;
  readonly variant: MarkdownVariant;
};

const BARE_ATTACHMENT_RE = /^https:\/\/[^\s<>()"'`]{1,2048}$/;

const renderInlineLines = ({ input, keyPrefix, variant }: InlineLinesParams): ReactNode =>
  input.split('\n').map((line, lineIndex, lines) => {
    const trimmed = line.trim();
    const isBare = trimmed.length <= 2060 && BARE_ATTACHMENT_RE.test(trimmed);
    return (
      <Fragment key={`${keyPrefix}-${lineIndex}`}>
        {isBare ? (
          <AttachmentMedia
            url={trimmed}
            imageClassName={variant === 'preview' ? COMMENT_IMAGE_CLASS : undefined}
          />
        ) : (
          renderInline(line, `${keyPrefix}-${lineIndex}`, variant)
        )}
        {lineIndex < lines.length - 1 && <br />}
      </Fragment>
    );
  });

const HEADING_CLASS: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
  1: 'text-heading text-foreground',
  2: 'text-heading text-foreground',
  3: 'text-heading text-foreground',
  4: 'text-meta text-muted-foreground',
  5: 'text-meta text-muted-foreground',
  6: 'text-meta text-muted-foreground',
};

type RenderParams = {
  readonly block: Block;
  readonly id: string;
  readonly variant: MarkdownVariant;
  readonly depth: number;
};

const TWO_DIGIT_LIST_CLASS = 'pl-8';

const listClass = (variant: MarkdownVariant, depth: number): string => {
  if (variant === 'preview') {
    return 'flex flex-col gap-0.5 pl-5 marker:text-muted-foreground';
  }
  if (depth > 0) {
    return 'flex flex-col gap-1 pl-5 marker:text-faint-foreground';
  }
  return 'flex flex-col gap-1 pl-5 marker:text-muted-foreground';
};

const renderBlock = ({ block, id, variant, depth }: RenderParams): ReactNode => {
  const key = id;
  switch (block.kind) {
    case 'code': {
      if (variant === 'preview') {
        const line = firstMeaningfulLine({ text: block.content });
        return (
          <div key={key} className={PREVIEW_LINE_CLASS}>
            {line.length > 0 ? line : (block.lang ?? 'code')}
          </div>
        );
      }
      return (
        <CodeBlockFrame
          key={key}
          content={block.content}
          lang={block.lang}
          isClosed={block.isClosed}
        >
          <CodeBlockContent content={block.content} lang={block.lang} isOpen={!block.isClosed} />
        </CodeBlockFrame>
      );
    }
    case 'heading': {
      const Tag = `h${block.level}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
      const headingClass =
        variant === 'preview' ? 'font-semibold text-foreground' : HEADING_CLASS[block.level];
      return (
        <Tag key={key} className={cn(headingClass, 'wrap-anywhere')}>
          {renderInline(block.content, key, variant)}
        </Tag>
      );
    }
    case 'hr':
      return (
        <div
          key={key}
          role="separator"
          className="h-px w-full bg-gradient-to-r from-transparent via-border-soft to-transparent"
        />
      );
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      const isFoldable = variant === 'document' && isLongPathList({ items: block.items });
      const list = (
        <Tag
          key={key}
          start={block.ordered && block.start !== 1 ? block.start : undefined}
          className={cn(
            block.ordered ? 'list-decimal' : 'list-disc',
            listClass(variant, depth),
            block.ordered && block.start + block.items.length > 10 && TWO_DIGIT_LIST_CLASS,
          )}
        >
          {block.items.map((item, j) => (
            <li
              key={`${key}-${j}`}
              data-task={item.task ?? undefined}
              className={cn(
                'wrap-anywhere',
                item.task !== null && 'relative list-none',
                isFoldable && j >= LIST_SHOWN_WHEN_FOLDED && FOLDED_ITEM_CLASS,
              )}
            >
              {item.task !== null && renderTaskMark({ task: item.task })}
              {item.children.length === 0 ? (
                renderInlineLines({ input: item.content, keyPrefix: `${key}-${j}`, variant })
              ) : (
                <div className="flex flex-col gap-1">
                  <div>
                    {renderInlineLines({ input: item.content, keyPrefix: `${key}-${j}`, variant })}
                  </div>
                  {item.children.map((child, ci) =>
                    renderBlock({
                      block: child,
                      id: `${key}-${j}-c${ci}`,
                      variant,
                      depth: depth + 1,
                    }),
                  )}
                </div>
              )}
            </li>
          ))}
        </Tag>
      );
      return isFoldable ? (
        <FoldFrame key={key} hiddenCount={block.items.length - LIST_SHOWN_WHEN_FOLDED}>
          {list}
        </FoldFrame>
      ) : (
        list
      );
    }
    case 'quote':
      return (
        <blockquote
          key={key}
          className="flex flex-col gap-2 border-l-2 border-border-soft pl-3 text-muted-foreground wrap-anywhere"
        >
          {block.lines.map((ln, j) => (
            <p key={`${key}-${j}`}>{renderInline(ln, `${key}-${j}`, variant)}</p>
          ))}
        </blockquote>
      );
    case 'table': {
      if (variant === 'preview') {
        return (
          <div key={key} className={PREVIEW_LINE_CLASS}>
            {block.headers.join(' | ')}
          </div>
        );
      }
      return renderTable({
        keyPrefix: key,
        headers: block.headers,
        alignments: block.align,
        rows: block.rows,
        renderCell: ({ text, keyPrefix, tails }) =>
          renderInlineNodes({ nodes: parseInline({ text }), keyPrefix, variant, tails }),
      });
    }
    case 'callout': {
      const style = ctxStyleForTag({ tag: block.tag });
      const Icon = style.icon;
      const label = ctxTagLabel({ tag: block.tag });
      if (variant === 'preview') {
        return (
          <div key={key} className="flex min-w-0 items-center gap-2 text-body">
            <span
              data-block="chip"
              data-tone={label}
              data-color={style.tone}
              className={cn(CHIP_CLASS, style.chipClass)}
            >
              <Icon size={ICON_SIZE.mark} aria-hidden />
              {label}
            </span>
            <span className="min-w-0 truncate text-muted-foreground">
              {firstMeaningfulLine({ text: block.content })}
            </span>
          </div>
        );
      }
      return (
        <div
          key={key}
          data-block="callout"
          data-tone={label}
          data-color={style.tone}
          className="relative flex flex-col gap-2 overflow-hidden rounded-md bg-subtle p-default"
        >
          <span
            aria-hidden
            data-block="callout-rail"
            className={cn('absolute inset-y-0 left-0 w-0.5', style.railClass)}
          />
          <div
            data-block="callout-label"
            className="inline-flex items-center gap-2 text-meta text-muted-foreground"
          >
            <Icon size={ICON_SIZE.mark} aria-hidden className={style.iconClass} />
            <span className="inline-block first-letter:uppercase">{label}</span>
          </div>
          <div
            data-block="callout-body"
            className="flex flex-col gap-2 text-foreground wrap-anywhere"
          >
            {block.blocks.map((child, ci) =>
              renderBlock({ block: child, id: `${key}-c${ci}`, variant, depth }),
            )}
          </div>
        </div>
      );
    }
    case 'details':
      return (
        <DetailsBlock
          key={key}
          label={renderInline(block.summary, `${key}-s`, variant)}
          isOpenAtStart={block.isOpen}
        >
          {block.blocks.map((child, ci) =>
            renderBlock({ block: child, id: `${key}-d${ci}`, variant, depth: depth + 1 }),
          )}
        </DetailsBlock>
      );
    case 'facts': {
      if (variant === 'preview') {
        return renderKitPreview({ key, entries: block.entries });
      }
      return (
        <dl
          key={key}
          data-block="facts"
          className="grid grid-cols-[minmax(6rem,max-content)_1fr] gap-x-4 gap-y-2"
        >
          {block.entries.map((entry, ei) => (
            <Fragment key={`${key}-f${ei}`}>
              <dt className="pt-px leading-5">
                <Eyebrow label={renderInline(entry.label, `${key}-f${ei}-l`, variant)} />
              </dt>
              <dd className="min-w-0 text-foreground wrap-anywhere">
                {renderInline(entry.value, `${key}-f${ei}-v`, variant)}
                {entry.hint !== null && (
                  <span className="text-muted-foreground">
                    {' · '}
                    {renderInline(entry.hint, `${key}-f${ei}-h`, variant)}
                  </span>
                )}
              </dd>
            </Fragment>
          ))}
        </dl>
      );
    }
    case 'metrics': {
      if (variant === 'preview') {
        return renderKitPreview({ key, entries: block.entries });
      }
      return (
        <div
          key={key}
          data-block="metrics"
          className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-2"
        >
          {block.entries.map((entry, ei) => (
            <div
              key={`${key}-m${ei}`}
              data-block="metric"
              className="flex min-w-0 flex-col gap-0.5 rounded-md border border-border-soft p-default"
            >
              <Eyebrow label={renderInline(entry.label, `${key}-m${ei}-l`, variant)} />
              <span
                data-block="metric-value"
                className="text-display text-foreground tabular-nums wrap-anywhere"
              >
                {renderInline(entry.value, `${key}-m${ei}-v`, variant)}
              </span>
              {entry.hint !== null && (
                <span className="text-meta text-muted-foreground">
                  {renderInline(entry.hint, `${key}-m${ei}-h`, variant)}
                </span>
              )}
            </div>
          ))}
        </div>
      );
    }
    case 'timeline': {
      if (variant === 'preview') {
        return renderKitPreview({ key, entries: block.entries });
      }
      return (
        <ol key={key} data-block="timeline" className="flex flex-col">
          {block.entries.map((entry, ei) => (
            <li
              key={`${key}-t${ei}`}
              data-block="timeline-entry"
              className="relative grid grid-cols-[minmax(4.5rem,max-content)_1fr] gap-x-default pb-tight pl-4 last:pb-0"
            >
              <span
                aria-hidden
                data-block="timeline-dot"
                className="absolute left-0 top-[0.55em] size-1.5 rounded-full bg-primary"
              />
              <span className="text-[0.9em] text-muted-foreground tabular-nums">
                {renderInline(entry.label, `${key}-t${ei}-l`, variant)}
              </span>
              <span className="min-w-0 text-foreground wrap-anywhere">
                {renderInline(entry.value, `${key}-t${ei}-v`, variant)}
                {entry.hint !== null && (
                  <span className="text-muted-foreground">
                    {' · '}
                    {renderInline(entry.hint, `${key}-t${ei}-h`, variant)}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>
      );
    }
    case 'compare': {
      if (variant === 'preview') {
        return (
          <div key={key} className={PREVIEW_LINE_CLASS}>
            Before / After
          </div>
        );
      }
      return (
        <div
          key={key}
          data-block="compare"
          className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-default"
        >
          <div data-block="compare-col" data-side="before" className="flex min-w-0 flex-col gap-2">
            <Eyebrow label="Before" />
            <div className="flex flex-col gap-2">
              {block.before.map((child, ci) =>
                renderBlock({ block: child, id: `${key}-be${ci}`, variant, depth: depth + 1 }),
              )}
            </div>
          </div>
          <div data-block="compare-col" data-side="after" className="flex min-w-0 flex-col gap-2">
            <Eyebrow label="After" />
            <div className="flex flex-col gap-2">
              {block.after.map((child, ci) =>
                renderBlock({ block: child, id: `${key}-af${ci}`, variant, depth: depth + 1 }),
              )}
            </div>
          </div>
        </div>
      );
    }
    case 'bars': {
      if (variant === 'preview') {
        return renderKitPreview({ key, entries: block.entries });
      }
      const max = Math.max(
        1,
        ...block.entries.map((entry) => barMagnitude({ value: entry.value })),
      );
      return (
        <div key={key} data-block="bars" className="flex flex-col gap-default">
          {block.entries.map((entry, ei) => {
            const width = Math.max(
              4,
              Math.round((barMagnitude({ value: entry.value }) / max) * 300),
            );
            return (
              <div key={`${key}-ba${ei}`} data-block="bar" className="flex flex-col gap-1">
                <span className="text-meta text-muted-foreground">
                  {renderInline(entry.label, `${key}-ba${ei}-l`, variant)}
                </span>
                <svg
                  width="100%"
                  height="10"
                  viewBox="0 0 300 10"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={entry.value}
                >
                  <rect data-block="bar-track" width="300" height="10" rx="3" />
                  <rect data-block="bar-fill" width={width} height="10" rx="3" />
                </svg>
                <span className="text-meta text-muted-foreground">
                  {renderInline(entry.value, `${key}-ba${ei}-v`, variant)}
                  {entry.hint !== null && (
                    <>
                      {' · '}
                      {renderInline(entry.hint, `${key}-ba${ei}-h`, variant)}
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      );
    }
    case 'pagebreak':
      if (variant === 'preview') {
        return null;
      }
      return (
        <div
          key={key}
          aria-hidden
          data-block="pagebreak"
          className="h-0 w-full border-t border-dashed border-border-soft"
        />
      );
    case 'paragraph': {
      return (
        <p
          key={key}
          data-block={block.isTree ? 'tree' : undefined}
          className={cn('wrap-anywhere', block.isTree && 'whitespace-pre-wrap font-mono')}
        >
          {block.isTree
            ? renderInline(block.content, key, variant)
            : renderInlineLines({ input: block.content, keyPrefix: key, variant })}
        </p>
      );
    }
  }
};

type RenderedBlock = {
  readonly block: Block;
  readonly node: ReactNode;
};

type RenderedCache = ReadonlyMap<string, RenderedBlock>;

type CachedBlockParams = {
  readonly block: Block;
  readonly id: string;
  readonly variant: MarkdownVariant;
  readonly previous: RenderedCache;
  readonly next: Map<string, RenderedBlock>;
  readonly fresh?: FreshTail | undefined;
};

const renderCachedBlock = ({
  block,
  id,
  variant,
  previous,
  next,
  fresh,
}: CachedBlockParams): ReactNode => {
  const hit = previous.get(id);
  const node =
    hit !== undefined && hit.block === block
      ? hit.node
      : renderBlock({ block, id, variant, depth: 0 });
  next.set(id, { block, node });
  return fresh === undefined ? node : freshenNode({ node, tail: fresh });
};

const MarkdownImpl = ({ text, className, variant = 'document', fresh }: MarkdownProps) => {
  const blockCacheRef = useRef<BlockCache>(new Map());
  const renderedRef = useRef<{ readonly variant: MarkdownVariant; readonly cache: RenderedCache }>({
    variant,
    cache: new Map(),
  });
  const content = useMemo(() => {
    try {
      const { document, cache } = parseStableMarkdown({ text, previous: blockCacheRef.current });
      const previous =
        renderedRef.current.variant === variant ? renderedRef.current.cache : new Map();
      const next = new Map<string, RenderedBlock>();
      const rendered =
        variant === 'preview'
          ? document.blocks.map((block, idx) =>
              renderCachedBlock({ block, id: `b-${idx}`, variant, previous, next }),
            )
          : document.sections.map((section, si) => {
              const blocks = section.map((block, bi) =>
                renderCachedBlock({
                  block,
                  id: `b-${si}-${bi}`,
                  variant,
                  previous,
                  next,
                  fresh:
                    si === document.sections.length - 1 && bi === section.length - 1
                      ? fresh
                      : undefined,
                }),
              );
              if (section[0]?.kind !== 'heading') {
                return (
                  <div key={`s-${si}`} className="flex flex-col gap-default">
                    {blocks}
                  </div>
                );
              }
              return (
                <div key={`s-${si}`} data-block="section" className="flex flex-col gap-2">
                  {blocks[0]}
                  {blocks.length > 1 ? (
                    <div className="flex flex-col gap-default">{blocks.slice(1)}</div>
                  ) : null}
                </div>
              );
            });
      blockCacheRef.current = cache;
      renderedRef.current = { variant, cache: next };
      return rendered;
    } catch (error) {
      console.error('[markdown-fallback]', error);
      return <pre className="whitespace-pre-wrap break-words">{text}</pre>;
    }
  }, [text, variant, fresh]);

  if (variant === 'preview') {
    return (
      <div
        data-reading-region=""
        className={cn('flex flex-col gap-1 text-body text-foreground', className)}
      >
        {content}
      </div>
    );
  }

  return (
    <div
      data-reading-region=""
      className={cn('flex flex-col gap-default text-prose text-foreground', className)}
    >
      {content}
    </div>
  );
};

export const Markdown = memo(MarkdownImpl);
