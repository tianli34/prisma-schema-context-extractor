import { parseSchema } from './prisma-parser';
import type {
  PrismaBlock,
  PrismaField,
  ExtractionResult,
  FieldLocationResult,
  RelationInfo,
  IndexInfo,
  ModelSummary,
  GlobalSummary,
} from './prisma-types';

// ─── Index ─────────────────────────────────────────────────────────────────────

export class PrismaExtractor {
  private blocks: PrismaBlock[];
  private blockMap: Map<string, PrismaBlock>;
  private schema: string;

  constructor(schema: string) {
    this.schema = schema;
    this.blocks = parseSchema(schema);
    this.blockMap = new Map(this.blocks.map((b) => [b.name, b]));
  }

  get allBlocks(): PrismaBlock[] {
    return this.blocks;
  }

  // ─── Feature 1: Extract block by exact name (no dependency resolution) ──────

  /**
   * Extract a block by kind+name, e.g. ("model", "User") or just ("User").
   * Returns null if not found.
   */
  extractBlock(name: string, kind?: 'model' | 'enum' | 'type'): PrismaBlock | null {
    for (const block of this.blocks) {
      if (block.name === name && (!kind || block.kind === kind)) {
        return block;
      }
    }
    return null;
  }

  /**
   * Extract block only — no dependency resolution.
   * Returns exactly the matched block with no related enums or models.
   */
  extractBlockOnly(query: string): ExtractionResult {
    const { kind, name, trimmed } = this.parseQuery(query);

    const block = this.extractBlock(name, kind);
    const blocks = block ? [block] : [];

    return {
      query: trimmed,
      blocks,
      dependencyBlocks: [],
      all: blocks,
      rawText: blocks.map((b) => b.raw).join('\n\n'),
    };
  }

  /**
   * Convenience: parse "model User" or "User" and extract.
   */
  extractByQuery(query: string): ExtractionResult {
    const { kind, name, trimmed } = this.parseQuery(query);

    const block = this.extractBlock(name, kind);
    const blocks = block ? [block] : [];
    const dependencyBlocks = block ? this.resolveDeps(block, new Set([block.name])) : [];
    const all = this.dedup([...blocks, ...dependencyBlocks]);

    return {
      query: trimmed,
      blocks,
      dependencyBlocks,
      all,
      rawText: all.map((b) => b.raw).join('\n\n'),
    };
  }

  /**
   * Parse query string into kind + name components.
   */
  private parseQuery(query: string): { kind: 'model' | 'enum' | 'type' | undefined; name: string; trimmed: string } {
    const trimmed = query.trim();
    let kind: 'model' | 'enum' | 'type' | undefined;
    let name: string;

    const kindMatch = trimmed.match(/^(model|enum|type)\s+(\w+)$/i);
    if (kindMatch) {
      kind = kindMatch[1].toLowerCase() as 'model' | 'enum' | 'type';
      name = kindMatch[2];
    } else {
      name = trimmed;
    }

    return { kind, name, trimmed };
  }

  // ─── Feature 2: Dependency resolution ───────────────────────────────────────

  /**
   * For a given block, collect all referenced enums and related model primary key fields.
   */
  private resolveDeps(block: PrismaBlock, visited: Set<string>): PrismaBlock[] {
    const deps: PrismaBlock[] = [];

    for (const field of block.fields) {
      const refName = field.type;
      if (visited.has(refName)) continue;

      const refBlock = this.blockMap.get(refName);
      if (!refBlock) continue;

      visited.add(refName);

      if (refBlock.kind === 'enum') {
        // Include full enum
        deps.push(refBlock);
      } else if (refBlock.kind === 'model') {
        // Include a slim version of the related model (pk + relation fields)
        const slimBlock = this.slimModel(refBlock);
        deps.push(slimBlock);
        // Recurse into enum deps of slim fields
        for (const f of slimBlock.fields) {
          if (visited.has(f.type)) continue;
          const depBlock = this.blockMap.get(f.type);
          if (depBlock?.kind === 'enum') {
            visited.add(f.type);
            deps.push(depBlock);
          }
        }
      }
    }

    // Also scan block-level attributes for referenced fields/types
    return deps;
  }

  /**
   * Return a copy of a model with only its @id field(s) and relation fields,
   * plus @@id/@@unique block attributes – sufficient for Agent context.
   */
  private slimModel(block: PrismaBlock): PrismaBlock {
    const importantFields = block.fields.filter((f) => {
      const attrNames = f.attributes.map((a) => a.name);
      return (
        attrNames.includes('id') ||
        attrNames.includes('unique') ||
        attrNames.includes('relation') ||
        f.name === 'id'
      );
    });

    // Always show at least first 3 fields if nothing matched
    const fields = importantFields.length > 0 ? importantFields : block.fields.slice(0, 3);

    const omittedCount = block.fields.length - fields.length;
    const ellipsisField: PrismaField | null =
      omittedCount > 0
        ? {
            name: `// … ${omittedCount} more field(s) omitted`,
            type: '',
            isList: false,
            isOptional: false,
            attributes: [],
            lineNumber: -1,
            raw: `// … ${omittedCount} more field(s) omitted`,
          }
        : null;

    return {
      ...block,
      fields: ellipsisField ? [...fields, ellipsisField] : fields,
      raw: this.reconstructRaw(block.name, block.kind, fields, block.blockAttributes, omittedCount),
    };
  }

  private reconstructRaw(
    name: string,
    kind: string,
    fields: PrismaField[],
    blockAttrs: PrismaBlock['blockAttributes'],
    omitted: number
  ): string {
    const lines = [`${kind} ${name} {`];
    for (const f of fields) {
      lines.push(`  ${f.raw}`);
    }
    if (omitted > 0) lines.push(`  // … ${omitted} more field(s) omitted`);
    for (const a of blockAttrs) lines.push(`  ${a.raw}`);
    lines.push('}');
    return lines.join('\n');
  }

  private dedup(blocks: PrismaBlock[]): PrismaBlock[] {
    const seen = new Set<string>();
    return blocks.filter((b) => {
      const key = `${b.kind}:${b.name}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  // ─── Feature 3: Field location ───────────────────────────────────────────────

  /**
   * Locate a field by "ModelName.fieldName".
   * Returns the field, parent block, and context lines.
   */
  locateField(dotQuery: string, contextRadius = 3): FieldLocationResult | null {
    const parts = dotQuery.split('.');
    if (parts.length < 2) return null;

    const modelName = parts[0];
    const fieldName = parts[1];

    const block = this.extractBlock(modelName, 'model');
    if (!block) return null;

    const field = block.fields.find((f) => f.name === fieldName);
    if (!field) return null;

    // Get context lines from raw schema
    const schemaLines = this.schema.split('\n');
    const lineIdx = field.lineNumber - 1; // 0-indexed
    const start = Math.max(0, lineIdx - contextRadius);
    const end = Math.min(schemaLines.length - 1, lineIdx + contextRadius);

    const contextLines = schemaLines.slice(start, end + 1).map((text, i) => ({
      lineNumber: start + i + 1,
      text,
    }));

    return { field, parentBlock: block, contextLines };
  }

  // ─── Feature 4: Structured JSON output ──────────────────────────────────────

  /**
   * Return structured JSON representation of a block with full position info.
   */
  structuredBlock(name: string): object | null {
    const block = this.blockMap.get(name);
    if (!block) return null;

    return {
      kind: block.kind,
      name: block.name,
      range: block.range,
      comments: block.comments,
      fields: block.fields.map((f) => ({
        name: f.name,
        type: f.type,
        isList: f.isList,
        isOptional: f.isOptional,
        lineNumber: f.lineNumber,
        attributes: f.attributes.map((a) => ({
          name: a.name,
          args: a.args,
          raw: a.raw,
        })),
        comment: f.comment,
        raw: f.raw,
      })),
      blockAttributes: block.blockAttributes.map((a) => ({
        name: a.name,
        args: a.args,
        raw: a.raw,
      })),
    };
  }

  // ─── Feature 5: Semantic queries ─────────────────────────────────────────────

  /** Extract @relation info from a field's attributes */
  private parseRelation(field: PrismaField, _modelName: string): RelationInfo | null {
    const relAttr = field.attributes.find((a) => a.name === 'relation');
    if (!relAttr && !this.blockMap.has(field.type)) return null;

    // Only handle fields whose type is a known model
    const relatedModel = field.type;
    if (!this.blockMap.has(relatedModel) || this.blockMap.get(relatedModel)?.kind !== 'model') {
      return null;
    }

    const info: RelationInfo = {
      fieldName: field.name,
      relatedModel,
      isList: field.isList,
      isOptional: field.isOptional,
    };

    if (relAttr) {
      for (const arg of relAttr.args) {
        const trimmed = arg.trim();
        if (trimmed.startsWith('fields:')) {
          info.fields = trimmed
            .replace(/^fields:\s*\[/, '')
            .replace(/\]$/, '')
            .split(',')
            .map((s) => s.trim());
        } else if (trimmed.startsWith('references:')) {
          info.references = trimmed
            .replace(/^references:\s*\[/, '')
            .replace(/\]$/, '')
            .split(',')
            .map((s) => s.trim());
        } else if (trimmed.startsWith('onDelete:')) {
          info.onDelete = trimmed.replace(/^onDelete:\s*/, '');
        } else if (trimmed.startsWith('onUpdate:')) {
          info.onUpdate = trimmed.replace(/^onUpdate:\s*/, '');
        } else if (!trimmed.includes(':')) {
          // positional first arg = relation name
          info.relationName = trimmed.replace(/^["']|["']$/g, '');
        }
      }
    }

    return info;
  }

  /**
   * Summarize indexes / constraints / relations for one model.
   */
  modelSummary(name: string): ModelSummary | null {
    const block = this.extractBlock(name, 'model');
    if (!block) return null;

    const indexes: IndexInfo[] = [];
    const uniqueConstraints: IndexInfo[] = [];
    let primaryKey: IndexInfo | null = null;
    const relations: RelationInfo[] = [];

    // Field-level attributes
    for (const field of block.fields) {
      for (const attr of field.attributes) {
        if (attr.name === 'id') {
          primaryKey = { kind: '@id', fields: [field.name], raw: attr.raw, lineNumber: field.lineNumber };
        } else if (attr.name === 'unique') {
          uniqueConstraints.push({ kind: '@unique', fields: [field.name], raw: attr.raw, lineNumber: field.lineNumber });
        }
      }
      const rel = this.parseRelation(field, name);
      if (rel) relations.push(rel);
    }

    // Block-level attributes
    for (const bAttr of block.blockAttributes) {
      const parseFields = (args: string[]): string[] => {
        const joined = args.join(', ');
        const m = joined.match(/\[([^\]]+)\]/);
        if (m) return m[1].split(',').map((s) => s.trim());
        return args;
      };

      if (bAttr.name === 'id') {
        primaryKey = { kind: '@@id', fields: parseFields(bAttr.args), raw: bAttr.raw };
      } else if (bAttr.name === 'unique') {
        uniqueConstraints.push({ kind: '@@unique', fields: parseFields(bAttr.args), raw: bAttr.raw });
      } else if (bAttr.name === 'index') {
        indexes.push({ kind: '@@index', fields: parseFields(bAttr.args), raw: bAttr.raw });
      }
    }

    return {
      name,
      range: block.range,
      primaryKey,
      uniqueConstraints,
      indexes,
      relations,
      fieldCount: block.fields.length,
      fields: block.fields,
    };
  }

  /**
   * Global summary of all blocks.
   */
  globalSummary(): GlobalSummary {
    const models: ModelSummary[] = [];
    const enums: GlobalSummary['enums'] = [];
    const types: GlobalSummary['types'] = [];

    for (const block of this.blocks) {
      if (block.kind === 'model') {
        const s = this.modelSummary(block.name);
        if (s) models.push(s);
      } else if (block.kind === 'enum') {
        enums.push({
          name: block.name,
          values: block.fields.map((f) => f.name),
          range: block.range,
        });
      } else if (block.kind === 'type') {
        types.push({ name: block.name, range: block.range });
      }
    }

    return { models, enums, types };
  }
}
