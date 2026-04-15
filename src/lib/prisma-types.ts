// ─── Core AST Types ────────────────────────────────────────────────────────────

export type BlockKind = 'model' | 'enum' | 'type';

export interface LineRange {
  start: number; // 1-indexed
  end: number;   // 1-indexed, inclusive
}

export interface FieldAttribute {
  name: string;        // e.g. "id", "unique", "relation", "default", "map"
  args: string[];      // raw argument strings
  raw: string;         // full raw text e.g. @relation(fields:[userId], references:[id])
}

export interface BlockAttribute {
  name: string;        // e.g. "id", "unique", "index", "map"
  args: string[];
  raw: string;         // full raw text e.g. @@index([field1, field2])
}

export interface PrismaField {
  name: string;
  type: string;        // base type, e.g. "String", "Int", "User"
  isList: boolean;
  isOptional: boolean;
  attributes: FieldAttribute[];
  comment?: string;
  lineNumber: number;  // 1-indexed
  raw: string;         // original line text (trimmed)
}

export interface PrismaBlock {
  kind: BlockKind;
  name: string;
  fields: PrismaField[];        // for enum: values stored as fields with no type
  blockAttributes: BlockAttribute[];
  range: LineRange;
  raw: string;                  // full original text of the block
  comments: string[];           // leading doc-comments (///)
}

// ─── Query Result Types ────────────────────────────────────────────────────────

export interface ExtractionResult {
  query: string;
  blocks: PrismaBlock[];
  dependencyBlocks: PrismaBlock[];
  all: PrismaBlock[];           // blocks + dependencyBlocks (de-duped)
  rawText: string;              // concatenated raw text
}

export interface FieldLocationResult {
  field: PrismaField;
  parentBlock: PrismaBlock;
  contextLines: { lineNumber: number; text: string }[];
}

export interface RelationInfo {
  fieldName: string;
  relatedModel: string;
  isList: boolean;
  isOptional: boolean;
  fields?: string[];
  references?: string[];
  onDelete?: string;
  onUpdate?: string;
  relationName?: string;
}

export interface IndexInfo {
  kind: '@@index' | '@@unique' | '@@id' | '@id' | '@unique';
  fields: string[];
  raw: string;
  lineNumber?: number;
}

export interface ModelSummary {
  name: string;
  range: LineRange;
  primaryKey: IndexInfo | null;
  uniqueConstraints: IndexInfo[];
  indexes: IndexInfo[];
  relations: RelationInfo[];
  fieldCount: number;
  fields: PrismaField[];
}

export interface GlobalSummary {
  models: ModelSummary[];
  enums: { name: string; values: string[]; range: LineRange }[];
  types: { name: string; range: LineRange }[];
}
