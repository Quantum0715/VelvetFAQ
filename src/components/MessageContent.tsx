import { Fragment } from 'react';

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
  const lines = content.split('\n');
  const blocks: Array<{ type: 'paragraph' | 'list'; items: string[] }> = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    const numberedMatch = line.match(/^\d+[.)]\s+(.*)$/);
    if (bulletMatch || numberedMatch) {
      const text = (bulletMatch?.[1] ?? numberedMatch?.[1] ?? '').trim();
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === 'list') {
        prev.items.push(text);
      } else {
        blocks.push({ type: 'list', items: [text] });
      }
    } else {
      blocks.push({ type: 'paragraph', items: [line] });
    }
  }

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-[var(--vf-text)] sm:text-[15px]">
      {blocks.map((block, blockIdx) =>
        block.type === 'list' ? (
          <ul key={blockIdx} className="space-y-1.5 pl-4">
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
        ) : (
          <p key={blockIdx}>{renderInlineFormatting(block.items[0])}</p>
        ),
      )}
    </div>
  );
}
