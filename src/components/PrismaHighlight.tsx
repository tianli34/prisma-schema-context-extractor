interface Props {
  code: string;
  highlightLine?: number; // 1-indexed line to highlight
}

type TokenKind =
  | 'keyword'
  | 'type'
  | 'attribute'
  | 'string'
  | 'number'
  | 'comment'
  | 'punctuation'
  | 'identifier'
  | 'plain';

interface Token {
  kind: TokenKind;
  text: string;
}

const KEYWORDS = new Set([
  'model', 'enum', 'type', 'generator', 'datasource',
  'true', 'false', 'null',
]);

const SCALAR_TYPES = new Set([
  'String', 'Int', 'Float', 'Boolean', 'DateTime',
  'Json', 'Bytes', 'BigInt', 'Decimal', 'Unsupported',
]);

function tokenizeLine(line: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  const push = (kind: TokenKind, text: string) => tokens.push({ kind, text });

  while (i < line.length) {
    // Comment
    if (line[i] === '/' && line[i + 1] === '/') {
      push('comment', line.slice(i));
      break;
    }

    // String
    if (line[i] === '"') {
      let j = i + 1;
      while (j < line.length && line[j] !== '"') j++;
      push('string', line.slice(i, j + 1));
      i = j + 1;
      continue;
    }

    // @@ or @ attribute
    if (line[i] === '@') {
      let j = i + 1;
      if (line[j] === '@') j++;
      while (j < line.length && /\w/.test(line[j])) j++;
      push('attribute', line.slice(i, j));
      i = j;
      continue;
    }

    // Number
    if (/\d/.test(line[i])) {
      let j = i;
      while (j < line.length && /[\d.]/.test(line[j])) j++;
      push('number', line.slice(i, j));
      i = j;
      continue;
    }

    // Punctuation
    if (/[{}()\[\]:,]/.test(line[i])) {
      push('punctuation', line[i]);
      i++;
      continue;
    }

    // Word
    if (/\w/.test(line[i])) {
      let j = i;
      while (j < line.length && /\w/.test(line[j])) j++;
      const word = line.slice(i, j);
      if (KEYWORDS.has(word)) push('keyword', word);
      else if (SCALAR_TYPES.has(word)) push('type', word);
      else push('identifier', word);
      i = j;
      continue;
    }

    // Everything else (spaces, ?, [], etc.)
    push('plain', line[i]);
    i++;
  }

  return tokens;
}

const TOKEN_COLORS: Record<TokenKind, string> = {
  keyword:    'text-violet-400 font-semibold',
  type:       'text-emerald-400',
  attribute:  'text-amber-400',
  string:     'text-sky-300',
  number:     'text-orange-300',
  comment:    'text-slate-500 italic',
  punctuation:'text-slate-400',
  identifier: 'text-slate-200',
  plain:      'text-slate-300',
};

export function PrismaHighlight({ code, highlightLine }: Props) {
  const lines = code.split('\n');

  return (
    <code className="block text-sm leading-6 font-mono">
      {lines.map((line, idx) => {
        const lineNum = idx + 1;
        const isHighlighted = highlightLine === lineNum;
        const tokens = tokenizeLine(line);

        return (
          <div
            key={idx}
            className={`flex ${isHighlighted ? 'bg-amber-500/10 border-l-2 border-amber-400' : ''}`}
          >
            <span className="select-none w-10 text-right pr-4 text-slate-600 text-xs leading-6 flex-shrink-0">
              {lineNum}
            </span>
            <span className="flex-1 whitespace-pre">
              {tokens.map((tok, ti) => (
                <span key={ti} className={TOKEN_COLORS[tok.kind]}>
                  {tok.text}
                </span>
              ))}
            </span>
          </div>
        );
      })}
    </code>
  );
}
