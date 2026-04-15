import type {
  BlockKind,
  BlockAttribute,
  FieldAttribute,
  PrismaBlock,
  PrismaField,
} from './prisma-types';

// ─── Attribute Parsing ─────────────────────────────────────────────────────────

/**
 * Parse balanced parentheses content from a string starting at `pos`.
 * Returns [content, endIndex].
 */
function parseParens(src: string, pos: number): [string, number] {
  if (src[pos] !== '(') return ['', pos - 1];
  let depth = 0;
  let i = pos;
  for (; i < src.length; i++) {
    if (src[i] === '(') depth++;
    else if (src[i] === ')') {
      depth--;
      if (depth === 0) break;
    }
  }
  return [src.slice(pos + 1, i), i];
}

/**
 * Split argument string by commas, but respecting nested brackets/parens.
 */
function splitArgs(raw: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of raw) {
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (ch === ',' && depth === 0) {
      args.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

/**
 * Parse all field-level attributes (@xxx) from a field line suffix.
 * The suffix is the part after `type modifier`.
 */
function parseFieldAttributes(suffix: string): FieldAttribute[] {
  const attrs: FieldAttribute[] = [];
  // Match @attrName optionally followed by (...)
  const re = /@(\w+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(suffix)) !== null) {
    const name = m[1];
    let args: string[] = [];
    let raw = `@${name}`;
    let endIdx = m.index + m[0].length;
    if (suffix[endIdx] === '(') {
      const [content, closeParen] = parseParens(suffix, endIdx);
      args = splitArgs(content);
      raw += `(${content})`;
      endIdx = closeParen + 1;
      re.lastIndex = endIdx;
    }
    attrs.push({ name, args, raw });
  }
  return attrs;
}

/**
 * Parse a block-level attribute (@@xxx) line.
 */
function parseBlockAttribute(line: string): BlockAttribute | null {
  const m = line.trim().match(/^@@(\w+)(.*)/);
  if (!m) return null;
  const name = m[1];
  const rest = m[2].trim();
  let args: string[] = [];
  let raw = `@@${name}`;
  if (rest.startsWith('(')) {
    const [content] = parseParens(rest, 0);
    args = splitArgs(content);
    raw += `(${content})`;
  }
  return { name, args, raw };
}

// ─── Field Line Parsing ────────────────────────────────────────────────────────

const MODIFIERS_RE = /^(\w+)\s+(\w+)(\?)?(\[\])?(.*)$/;

function parseFieldLine(line: string, lineNumber: number): PrismaField | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('@@')) return null;

  const m = trimmed.match(MODIFIERS_RE);
  if (!m) return null;

  const name = m[1];
  const type = m[2];
  // Prisma uses Type[]? or Type? []  — handle both orderings
  let isOptional = m[3] === '?' || false;
  let isList = m[4] === '[]' || false;

  let rest = (m[5] || '').trim();

  // Handle Type[]? ordering
  if (rest.startsWith('?')) {
    isOptional = true;
    rest = rest.slice(1).trim();
  }
  if (rest.startsWith('[]')) {
    isList = true;
    rest = rest.slice(2).trim();
  }

  // Extract inline comment
  let comment: string | undefined;
  const commentIdx = rest.search(/\/\//);
  if (commentIdx !== -1) {
    comment = rest.slice(commentIdx + 2).trim();
    rest = rest.slice(0, commentIdx).trim();
  }

  const attributes = parseFieldAttributes(rest);

  return {
    name,
    type,
    isList,
    isOptional,
    attributes,
    comment,
    lineNumber,
    raw: trimmed,
  };
}

// ─── Block Parser ──────────────────────────────────────────────────────────────

/**
 * Parse all top-level blocks (model / enum / type) from a schema string.
 */
export function parseSchema(schema: string): PrismaBlock[] {
  const lines = schema.split('\n');
  const blocks: PrismaBlock[] = [];

  let i = 0;
  while (i < lines.length) {

    // Collect leading doc comments
    const comments: string[] = [];
    while (i < lines.length && lines[i].trim().startsWith('///')) {
      comments.push(lines[i].trim().replace(/^\/\/\/\s?/, ''));
      i++;
    }

    const blockHeader = lines[i]?.trim().match(/^(model|enum|type)\s+(\w+)\s*\{/);
    if (!blockHeader) {
      i++;
      continue;
    }

    const kind = blockHeader[1] as BlockKind;
    const name = blockHeader[2];
    const startLine = i + 1; // 1-indexed

    // Find matching closing brace
    let depth = 0;
    let j = i;
    for (; j < lines.length; j++) {
      const l = lines[j];
      for (const ch of l) {
        if (ch === '{') depth++;
        else if (ch === '}') depth--;
      }
      if (depth === 0) break;
    }

    const endLine = j + 1; // 1-indexed
    const blockLines = lines.slice(i, j + 1);
    const raw = blockLines.join('\n');

    // Parse inner content
    const fields: PrismaField[] = [];
    const blockAttributes: BlockAttribute[] = [];

    for (let k = 1; k < blockLines.length - 1; k++) {
      const innerLine = blockLines[k];
      const innerTrimmed = innerLine.trim();

      if (!innerTrimmed || innerTrimmed.startsWith('//')) continue;

      if (innerTrimmed.startsWith('@@')) {
        const bAttr = parseBlockAttribute(innerTrimmed);
        if (bAttr) blockAttributes.push(bAttr);
        continue;
      }

      if (kind === 'enum') {
        // Enum values are simple identifiers
        if (/^\w+/.test(innerTrimmed)) {
          fields.push({
            name: innerTrimmed.split(/\s/)[0],
            type: 'EnumValue',
            isList: false,
            isOptional: false,
            attributes: parseFieldAttributes(innerTrimmed.slice(innerTrimmed.split(/\s/)[0].length)),
            lineNumber: startLine + k,
            raw: innerTrimmed,
          });
        }
        continue;
      }

      const field = parseFieldLine(innerLine, startLine + k);
      if (field) fields.push(field);
    }

    blocks.push({
      kind,
      name,
      fields,
      blockAttributes,
      range: { start: startLine, end: endLine },
      raw,
      comments,
    });

    i = j + 1;
  }

  return blocks;
}
