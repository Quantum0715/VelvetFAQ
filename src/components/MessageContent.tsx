import { Fragment } from 'react';
import { parseMessageBlocks } from '../utils/messageFormatting';

function renderInlineCodeAndText(text: string) {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-[var(--vf-bg-alt)] px-1.5 py-0.5 font-mono text-xs text-[var(--vf-text)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function renderInlineFormatting(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--vf-text)]">
          {renderInlineCodeAndText(part.slice(2, -2))}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-[var(--vf-text-muted)]">
          {renderInlineCodeAndText(part.slice(1, -1))}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-[var(--vf-bg-alt)] px-1.5 py-0.5 font-mono text-xs text-[var(--vf-text)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export default function MessageContent({ content }: { content: string }) {
  const blocks = parseMessageBlocks(content);

  return (
    <div className="space-y-3 text-sm leading-relaxed text-[var(--vf-text)] sm:text-[15px]">
      {blocks.map((block, blockIdx) => {
        if (block.type === 'heading') {
          return (
            <h3
              key={blockIdx}
              className={`pt-1 font-display font-semibold tracking-tight text-[var(--vf-text)] ${
                block.level <= 2 ? 'text-base sm:text-[17px]' : 'text-[15px] sm:text-base'
              }`}
            >
              {renderInlineFormatting(block.text)}
            </h3>
          );
        }

        if (block.type === 'formula') {
          return (
            <div
              key={blockIdx}
              className="overflow-x-auto rounded-xl border border-[var(--vf-border)] bg-[var(--vf-bg-alt)] px-3.5 py-2.5 font-mono text-xs text-[var(--vf-text)] sm:text-[13px]"
            >
              {block.text}
            </div>
          );
        }

        if (block.type === 'code') {
          return (
            <pre
              key={blockIdx}
              className="overflow-x-auto rounded-xl border border-[var(--vf-border)] bg-[var(--vf-bg-alt)] p-3 font-mono text-xs leading-relaxed text-[var(--vf-text)]"
            >
              <code>{block.code}</code>
            </pre>
          );
        }

        if (block.type === 'list') {
          if (block.ordered) {
            return (
              <ol key={blockIdx} className="space-y-1.5 pl-1">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx} className="flex items-start gap-2.5">
                    <span className="min-w-[1.25rem] font-semibold text-[var(--vf-kicker)]">
                      {itemIdx + 1}.
                    </span>
                    <span>{renderInlineFormatting(item)}</span>
                  </li>
                ))}
              </ol>
            );
          }

          return (
            <ul key={blockIdx} className="space-y-1.5 pl-3">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--vf-accent)]"
                  />
                  <span>{renderInlineFormatting(item)}</span>
                </li>
              ))}
            </ul>
          );
        }

        return <p key={blockIdx}>{renderInlineFormatting(block.text)}</p>;
      })}
    </div>
  );
}
