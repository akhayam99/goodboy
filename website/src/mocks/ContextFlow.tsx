import './ContextFlow.css';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { BrandMark } from '../components/BrandIcons';
import { Database } from './generated/icons';
import { WorkNode } from './kit';
import { KindGlyph } from './kit/KindGlyph';
import { AGENT_KIND_PALETTE } from './kit/spec';
import { CONTEXT_CASES } from './CONTEXT_CASES';
import { CONTEXT_FLOW_HOLDS } from './CONTEXT_FLOW_HOLDS';
import { CONTEXT_PARTS } from './CONTEXT_PARTS';
import { useStepLoop } from './useStepLoop';

type PacketStyle = CSSProperties & {
  readonly '--o': number;
};

const WRITTEN = CONTEXT_PARTS.filter((part) => part.isWritten);
const SENT = CONTEXT_PARTS.filter((part) => part.isSent);
const LAST_STEP = CONTEXT_FLOW_HOLDS.length - 1;

export const ContextFlow = () => {
  const { ref, step } = useStepLoop<HTMLDivElement>({ holds: CONTEXT_FLOW_HOLDS });
  const [index, setIndex] = useState(0);
  const [isPicked, setIsPicked] = useState(false);
  const lastStep = useRef(step);
  const item = CONTEXT_CASES[index] ?? CONTEXT_CASES[0];

  useEffect(() => {
    const wasLast = lastStep.current === LAST_STEP;
    lastStep.current = step;
    if (step === 0 && wasLast && !isPicked) {
      setIndex((current) => (current + 1) % CONTEXT_CASES.length);
    }
  }, [step, isPicked]);

  const isEnded = step >= 1;
  const isWritten = isEnded && item.isWriting;
  const isSent = step >= 2;
  const isRunning = step >= 3;
  const isFailed = item.ending === 'failed';

  return (
    <div ref={ref} className="cf" data-step={step} data-case={item.key}>
      <div className="cfSegment" role="group" aria-label="When a new agent starts">
        {CONTEXT_CASES.map((entry, entryIndex) => (
          <button
            key={entry.key}
            type="button"
            className="cfSegmentButton"
            aria-pressed={entryIndex === index}
            onClick={() => {
              setIsPicked(true);
              setIndex(entryIndex);
            }}
          >
            {entry.label}
          </button>
        ))}
      </div>
      <div className="cfStage" key={item.key} role="img" aria-label={item.description}>
        <section
          className="cfAgent"
          data-kind={item.from.kind}
          data-on={step === 0 ? '' : undefined}
          data-failed={isFailed && isEnded ? '' : undefined}
        >
          <div className="cfAgentHead">
            <KindGlyph kind={item.from.kind} />
            <span className="cfAgentName">{AGENT_KIND_PALETTE[item.from.kind].label}</span>
            <WorkNode
              state={isEnded ? item.ending : 'running'}
              label={isEnded ? item.reason : 'Running'}
              size="sm"
            />
          </div>
          <span className="cfModel">
            <BrandMark brand={item.from.provider} size={12} />
            {item.from.model}
          </span>
          {item.isWriting ? (
            <ul className="cfInbox">
              {WRITTEN.map((part, partIndex) => {
                const style: PacketStyle = { '--o': partIndex };
                return (
                  <li
                    key={part.key}
                    className="cfChip cfOut"
                    data-gone={isEnded ? '' : undefined}
                    style={style}
                  >
                    {part.label}
                  </li>
                );
              })}
            </ul>
          ) : (
            <span className="cfReason" data-on={isEnded ? '' : undefined}>
              {item.reason}
            </span>
          )}
        </section>
        <div className="cfLane" data-cut={isFailed ? '' : undefined} aria-hidden="true">
          {item.isWriting
            ? WRITTEN.map((part, partIndex) => {
                const style: PacketStyle = { '--o': partIndex };
                return (
                  <span
                    key={part.key}
                    className="cfPacket"
                    data-from=""
                    data-on={step === 1 ? '' : undefined}
                    style={style}
                  >
                    {part.label}
                  </span>
                );
              })
            : null}
        </div>
        <section className="cfStore">
          <h3 className="cfStoreHead">
            <Database size={14} />
            Shared context
          </h3>
          <ul className="cfParts">
            {CONTEXT_PARTS.map((part) => (
              <li
                key={part.key}
                className="cfPart"
                data-written={isWritten && !isSent && part.isWritten ? '' : undefined}
                data-sent={isSent && part.isSent ? '' : undefined}
                data-kept={isSent && !part.isSent ? '' : undefined}
              >
                <span className="cfPartLabel">{part.label}</span>
                <span className="cfPartValue">{isWritten ? part.after : part.before}</span>
              </li>
            ))}
          </ul>
        </section>
        <div className="cfLane" aria-hidden="true">
          {SENT.map((part, partIndex) => {
            const style: PacketStyle = { '--o': partIndex };
            return (
              <span
                key={part.key}
                className="cfPacket"
                data-on={step === 2 ? '' : undefined}
                style={style}
              >
                {part.label}
              </span>
            );
          })}
        </div>
        <section className="cfAgent" data-kind={item.to.kind} data-on={isSent ? '' : undefined}>
          <div className="cfAgentHead">
            <KindGlyph kind={item.to.kind} />
            <span className="cfAgentName">{AGENT_KIND_PALETTE[item.to.kind].label}</span>
            <WorkNode
              state={isRunning ? 'running' : 'queued'}
              label={isRunning ? 'Running' : 'Queued'}
              size="sm"
            />
          </div>
          <span className="cfModel">
            <BrandMark brand={item.to.provider} size={12} />
            {item.to.model}
          </span>
          <ul className="cfInbox">
            {SENT.map((part, partIndex) => {
              const style: PacketStyle = { '--o': partIndex };
              return (
                <li
                  key={part.key}
                  className="cfChip cfIn"
                  data-on={isSent ? '' : undefined}
                  style={style}
                >
                  {part.label}
                </li>
              );
            })}
          </ul>
          <span className="cfTokens" data-on={isRunning ? '' : undefined}>
            1.2k tokens
          </span>
        </section>
      </div>
    </div>
  );
};
