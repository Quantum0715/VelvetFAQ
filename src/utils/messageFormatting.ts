export type ParsedMessageBlock =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'formula'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'code'; language: string; code: string };

const LATEX_SYMBOL_MAP: Array<[RegExp, string]> = [
  [/\\(?:left|right)\s*([()[\]{}|.])/g, '$1'],
  [/\\(?:text|mathrm|mathbf|mathit|textbf)\{([^{}]+)\}/g, '$1'],
  [/\\chi\b/g, 'χ'],
  [/\\sum\b/g, '∑'],
  [/\\prod\b/g, '∏'],
  [/\\alpha\b/g, 'α'],
  [/\\beta\b/g, 'β'],
  [/\\gamma\b/g, 'γ'],
  [/\\delta\b/g, 'δ'],
  [/\\Delta\b/g, 'Δ'],
  [/\\epsilon\b/g, 'ε'],
  [/\\theta\b/g, 'θ'],
  [/\\lambda\b/g, 'λ'],
  [/\\mu\b/g, 'μ'],
  [/\\sigma\b/g, 'σ'],
  [/\\Sigma\b/g, 'Σ'],
  [/\\pi\b/g, 'π'],
  [/\\rho\b/g, 'ρ'],
  [/\\phi\b/g, 'φ'],
  [/\\omega\b/g, 'ω'],
  [/\\infty\b/g, '∞'],
  [/\\times\b/g, '×'],
  [/\\cdot\b/g, '·'],
  [/\\div\b/g, '÷'],
  [/\\pm\b/g, '±'],
  [/\\leq?\b/g, '≤'],
  [/\\geq?\b/g, '≥'],
  [/\\neq?\b/g, '≠'],
  [/\\approx\b/g, '≈'],
  [/\\(?:rightarrow|to)\b/g, '→'],
  [/\\leftarrow\b/g, '←'],
  [/\\in\b/g, '∈'],
  [/\\notin\b/g, '∉'],
  [/\\forall\b/g, '∀'],
  [/\\exists\b/g, '∃'],
  [/\\bar\{([^{}]+)\}/g, '$1̄'],
  [/\\hat\{([^{}]+)\}/g, '$1̂'],
  [/\\sqrt\{([^{}]+)\}/g, '√($1)'],
];

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  n: 'ⁿ',
  i: 'ⁱ',
};

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  i: 'ᵢ',
  j: 'ⱼ',
  k: 'ₖ',
  n: 'ₙ',
};

export function formatReadableMath(input: string): string {
  let out = input;

  // Strip block and inline LaTeX wrappers
  out = out
    .replace(/\\\[/g, '')
    .replace(/\\\]/g, '')
    .replace(/\\\(/g, '')
    .replace(/\\\)/g, '')
    .replace(/\$\$([\s\S]*?)\$\$/g, '$1')
    .replace(/\$([^$\n]+)\$/g, '$1');

  // Iteratively simplify \frac{a}{b} -> a / b (supports single-level nesting)
  for (let pass = 0; pass < 3; pass += 1) {
    const next = out.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, (_m, num: string, den: string) => {
      const cleanNum = num.trim();
      const cleanDen = den.trim();
      return `${cleanNum} / ${cleanDen}`;
    });
    if (next === out) break;
    out = next;
  }

  for (const [pattern, replacement] of LATEX_SYMBOL_MAP) {
    out = out.replace(pattern, replacement);
  }

  // Convert simple ^2, ^{2}, _i, _{i} into Unicode super/subscripts
  out = out.replace(/\^\{([0-9ni])\}|\^([0-9ni])/g, (_m, g1?: string, g2?: string) => {
    const ch = g1 ?? g2 ?? '';
    return SUPERSCRIPT_MAP[ch] ?? `^${ch}`;
  });

  out = out.replace(/_\{([0-9ijkn])\}|_([0-9ijkn])/g, (_m, g1?: string, g2?: string) => {
    const ch = g1 ?? g2 ?? '';
    return SUBSCRIPT_MAP[ch] ?? `_${ch}`;
  });

  return out;
}

export function cleanAiMarkdownFormatting(input: string): string {
  if (!input) return '';

  const lines = input.split('\n');
  const outputLines: string[] = [];
  let inCodeFence = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      inCodeFence = !inCodeFence;
      outputLines.push(rawLine);
      continue;
    }

    if (inCodeFence) {
      outputLines.push(rawLine);
      continue;
    }

    // Remove standalone horizontal dividers like --- or ***
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      outputLines.push('');
      continue;
    }

    // Drop standalone LaTeX display brackets \[ or \] or $$
    if (/^(?:\\\[|\\\]|\$\$)$/.test(trimmed)) {
      continue;
    }

    // Convert Markdown headings (`### 1. Title`) into clean bold headings (`**1. Title**`)
    const headingMatch = rawLine.match(/^\s*#{1,6}\s+(.+?)\s*#*$/);
    if (headingMatch) {
      const inner = formatReadableMath(headingMatch[1].trim());
      if (inner.startsWith('**') && inner.endsWith('**')) {
        outputLines.push(inner);
      } else {
        outputLines.push(`**${inner}**`);
      }
      continue;
    }

    // Clean any LaTeX syntax in normal lines
    outputLines.push(formatReadableMath(rawLine));
  }

  return outputLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function parseMessageBlocks(content: string): ParsedMessageBlock[] {
  const lines = content.split('\n');
  const blocks: ParsedMessageBlock[] = [];

  let inCodeFence = false;
  let codeLang = '';
  let codeBuffer: string[] = [];

  let inMathBlock = false;
  let mathBuffer: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    // Code block boundaries
    if (trimmed.startsWith('```')) {
      if (!inCodeFence) {
        inCodeFence = true;
        codeLang = trimmed.slice(3).trim();
        codeBuffer = [];
      } else {
        blocks.push({
          type: 'code',
          language: codeLang,
          code: codeBuffer.join('\n'),
        });
        inCodeFence = false;
        codeLang = '';
        codeBuffer = [];
      }
      continue;
    }

    if (inCodeFence) {
      codeBuffer.push(rawLine);
      continue;
    }

    // Explicit LaTeX display math block (\[ ... \] or $$ ... $$)
    if (trimmed === '\\[' || trimmed === '$$') {
      if (!inMathBlock) {
        inMathBlock = true;
        mathBuffer = [];
      } else {
        const cleanMath = formatReadableMath(mathBuffer.join(' ').trim());
        if (cleanMath) {
          blocks.push({ type: 'formula', text: cleanMath });
        }
        inMathBlock = false;
        mathBuffer = [];
      }
      continue;
    }

    if (trimmed === '\\]') {
      if (inMathBlock) {
        const cleanMath = formatReadableMath(mathBuffer.join(' ').trim());
        if (cleanMath) {
          blocks.push({ type: 'formula', text: cleanMath });
        }
        inMathBlock = false;
        mathBuffer = [];
      }
      continue;
    }

    if (inMathBlock) {
      if (trimmed) {
        mathBuffer.push(trimmed);
      }
      continue;
    }

    // Single-line display math: \[ ... \] or $$ ... $$
    const singleLineMath =
      trimmed.match(/^\\\[(.+)\\\]$/) ?? trimmed.match(/^\$\$(.+)\$\$$/);
    if (singleLineMath) {
      const cleanMath = formatReadableMath(singleLineMath[1].trim());
      if (cleanMath) {
        blocks.push({ type: 'formula', text: cleanMath });
      }
      continue;
    }

    if (!trimmed) continue;

    // Skip markdown horizontal dividers
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      continue;
    }

    // Strip blockquote marker neatly
    const effectiveLine = trimmed.replace(/^>\s+/, '');

    // Markdown headings (`### 1. What is the Chi-Square Test?`)
    const headingMatch = effectiveLine.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const cleanHeading = formatReadableMath(headingMatch[2].trim())
        .replace(/^\*\*(.+)\*\*$/, '$1');
      if (cleanHeading) {
        blocks.push({ type: 'heading', level, text: cleanHeading });
      }
      continue;
    }

    // Bold-only section title line (e.g., `**1. What is the Chi-Square Test?**`)
    const boldTitleMatch = effectiveLine.match(/^\*\*([^*\n]{2,110})\*\*$/);
    if (boldTitleMatch && !effectiveLine.endsWith('.')) {
      blocks.push({
        type: 'heading',
        level: 3,
        text: formatReadableMath(boldTitleMatch[1].trim()),
      });
      continue;
    }

    const bulletMatch = effectiveLine.match(/^[-*•]\s+(.*)$/);
    const numberedMatch = effectiveLine.match(/^\d+[.)]\s+(.*)$/);
    if (bulletMatch || numberedMatch) {
      const rawItem = (bulletMatch?.[1] ?? numberedMatch?.[1] ?? '').trim();
      const itemText = formatReadableMath(rawItem);
      const isOrdered = Boolean(numberedMatch);
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === 'list' && prev.ordered === isOrdered) {
        prev.items.push(itemText);
      } else {
        blocks.push({ type: 'list', ordered: isOrdered, items: [itemText] });
      }
      continue;
    }

    blocks.push({
      type: 'paragraph',
      text: formatReadableMath(effectiveLine),
    });
  }

  // Handle unclosed fence/math gracefully
  if (inCodeFence && codeBuffer.length > 0) {
    blocks.push({ type: 'code', language: codeLang, code: codeBuffer.join('\n') });
  }
  if (inMathBlock && mathBuffer.length > 0) {
    blocks.push({ type: 'formula', text: formatReadableMath(mathBuffer.join(' ')) });
  }

  return blocks;
}
