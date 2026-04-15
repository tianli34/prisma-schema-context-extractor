import { useState } from 'react';
import type React from 'react';
import { PrismaExtractor } from '../lib/prisma-extractor';
import { PrismaHighlight } from './PrismaHighlight';
import { JsonViewer } from './JsonViewer';
import type { ModelSummary } from '../lib/prisma-types';

interface Props {
  extractor: PrismaExtractor;
}

// ─── Shared UI Atoms ───────────────────────────────────────────────────────────

function Badge({ label, color }: { label: string; color: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${color}`}>
      {label}
    </span>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-500 mb-3">
      {children}
    </h3>
  );
}

function CodeBlock({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-slate-950 rounded-xl border border-slate-800 overflow-auto max-h-[480px]">
      <div className="p-4">{children}</div>
    </div>
  );
}

function QueryInput({
  value,
  onChange,
  placeholder,
  onSubmit,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  onSubmit: () => void;
  label: string;
}) {
  return (
    <div className="flex gap-2">
      <div className="flex-1 relative">
        <input
          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 font-mono"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          onKeyDown={(e) => e.key === 'Enter' && onSubmit()}
        />
      </div>
      <button
        onClick={onSubmit}
        className="px-4 py-2.5 bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium rounded-lg transition-colors"
      >
        {label}
      </button>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <button
      onClick={copy}
      className="text-xs px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-colors font-mono"
    >
      {copied ? '✓ Copied' : 'Copy'}
    </button>
  );
}

// ─── Feature 1: Block Extraction ──────────────────────────────────────────────

export function Feature1({ extractor }: Props) {
  const [query, setQuery] = useState('model Post');
  const [result, setResult] = useState<ReturnType<PrismaExtractor['extractBlockOnly']> | null>(null);
  const [activeTab, setActiveTab] = useState<'raw' | 'struct'>('raw');

  const run = () => {
    const r = extractor.extractBlockOnly(query);
    setResult(r);
  };

  const suggestions = ['model User', 'model Post', 'enum Role', 'enum UserStatus', 'model Session', 'Category'];

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-400 leading-relaxed">
        按名称精确抽取某个块（model / enum / type）。支持 <code className="text-violet-300 bg-slate-800 px-1 rounded">model User</code>、<code className="text-violet-300 bg-slate-800 px-1 rounded">enum Role</code> 或直接输入名称。
      </p>

      <div className="flex flex-wrap gap-2 mb-1">
        {suggestions.map((s) => (
          <button
            key={s}
            onClick={() => setQuery(s)}
            className="text-xs px-3 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-mono transition-colors"
          >
            {s}
          </button>
        ))}
      </div>

      <QueryInput value={query} onChange={setQuery} placeholder="model User" onSubmit={run} label="Extract" />

      {result && (
        <div className="space-y-3">
          {result.blocks.length === 0 ? (
            <div className="text-sm text-red-400 bg-red-950/30 border border-red-900 rounded-lg px-4 py-3">
              No block found for "<span className="font-mono">{result.query}</span>"
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <div className="flex gap-2">
                  {(['raw', 'struct'] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${
                        activeTab === tab
                          ? 'bg-violet-600 text-white'
                          : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab === 'raw' ? 'Raw Text' : 'Structured'}
                    </button>
                  ))}
                </div>
                <CopyButton text={activeTab === 'raw' ? result.rawText : JSON.stringify(result.all, null, 2)} />
              </div>

              {activeTab === 'raw' ? (
                <CodeBlock>
                  <PrismaHighlight code={result.rawText} />
                </CodeBlock>
              ) : (
                <CodeBlock>
                  <JsonViewer data={result.all} />
                </CodeBlock>
              )}

              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Lines:</span>
                {result.all.map((b) => (
                  <Badge
                    key={b.name}
                    label={`${b.name} [${b.range.start}–${b.range.end}]`}
                    color="bg-slate-800 text-slate-300"
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Feature 2: Dependency Resolution ────────────────────────────────────────

export function Feature2({ extractor }: Props) {
  const [query, setQuery] = useState('model Post');
  const [result, setResult] = useState<ReturnType<PrismaExtractor['extractByQuery']> | null>(null);

  const run = () => setResult(extractor.extractByQuery(query));

  const suggestions = ['model Post', 'model User', 'model Comment', 'model Session'];

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-400 leading-relaxed">
        抽取某个 model 时，自动附带其引用的 <code className="text-amber-300 bg-slate-800 px-1 rounded">enum</code> 和关联对端 <code className="text-emerald-300 bg-slate-800 px-1 rounded">model</code>（精简版：只含主键 + 关系字段），让 Agent 获得完整上下文。
      </p>

      <div className="flex flex-wrap gap-2 mb-1">
        {suggestions.map((s) => (
          <button key={s} onClick={() => setQuery(s)}
            className="text-xs px-3 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-mono transition-colors">
            {s}
          </button>
        ))}
      </div>

      <QueryInput value={query} onChange={setQuery} placeholder="model Post" onSubmit={run} label="Extract + Deps" />

      {result && result.blocks.length > 0 && (
        <div className="space-y-3">
          {/* Dependency graph visual */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap gap-3 items-center">
            {result.blocks.map((b) => (
              <div key={b.name} className="flex items-center gap-2">
                <div className="px-3 py-1.5 rounded-lg bg-violet-600/20 border border-violet-500/40 text-violet-300 text-sm font-mono font-medium">
                  {b.kind} {b.name}
                </div>
                {result.dependencyBlocks.length > 0 && (
                  <span className="text-slate-600 text-lg">→</span>
                )}
              </div>
            ))}
            {result.dependencyBlocks.map((b, i) => (
              <div key={b.name} className="flex items-center gap-2">
                <div className={`px-3 py-1.5 rounded-lg text-sm font-mono font-medium
                  ${b.kind === 'enum'
                    ? 'bg-amber-600/20 border border-amber-500/40 text-amber-300'
                    : 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-300'}`}>
                  {b.kind} {b.name}
                  {b.kind === 'model' && <span className="ml-1 text-xs opacity-60">(slim)</span>}
                </div>
                {i < result.dependencyBlocks.length - 1 && (
                  <span className="text-slate-600">·</span>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <SectionTitle>Combined Output</SectionTitle>
                <CopyButton text={result.rawText} />
              </div>
              <CodeBlock>
                <PrismaHighlight code={result.rawText} />
              </CodeBlock>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Feature 3: Field Location ─────────────────────────────────────────────────

export function Feature3({ extractor }: Props) {
  const [query, setQuery] = useState('User.email');
  const [radius, setRadius] = useState(3);
  const [result, setResult] = useState<ReturnType<PrismaExtractor['locateField']> | null | 'empty'>('empty');

  const run = () => setResult(extractor.locateField(query, radius));

  const suggestions = ['User.email', 'Post.slug', 'Post.authorId', 'Comment.parentId', 'Session.token'];

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-400 leading-relaxed">
        按 <code className="text-violet-300 bg-slate-800 px-1 rounded">Model.field</code> 定位字段定义行，返回字段元信息 + 所在 model 完整块 + 上下文行（可配置 ±N 行）。
      </p>

      <div className="flex flex-wrap gap-2 mb-1">
        {suggestions.map((s) => (
          <button key={s} onClick={() => setQuery(s)}
            className="text-xs px-3 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-mono transition-colors">
            {s}
          </button>
        ))}
      </div>

      <div className="flex gap-2 items-center">
        <div className="flex-1">
          <QueryInput value={query} onChange={setQuery} placeholder="User.email" onSubmit={run} label="Locate" />
        </div>
        <div className="flex items-center gap-2 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2">
          <label className="text-xs text-slate-500 whitespace-nowrap">±context</label>
          <input
            type="number" min={0} max={10} value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
            className="w-10 bg-transparent text-sm text-slate-200 text-center focus:outline-none"
          />
        </div>
      </div>

      {result && result !== 'empty' && (
        result === null ? (
          <div className="text-sm text-red-400 bg-red-950/30 border border-red-900 rounded-lg px-4 py-3">
            Field not found: "<span className="font-mono">{query}</span>"
          </div>
        ) : (
          <div className="space-y-3">
            {/* Field meta card */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <div className="text-xs text-slate-600 mb-1">Field</div>
                <div className="font-mono text-sm text-slate-100">{result.field.name}</div>
              </div>
              <div>
                <div className="text-xs text-slate-600 mb-1">Type</div>
                <div className="font-mono text-sm text-emerald-400">
                  {result.field.type}{result.field.isList ? '[]' : ''}{result.field.isOptional ? '?' : ''}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-600 mb-1">Line</div>
                <div className="font-mono text-sm text-amber-400">{result.field.lineNumber}</div>
              </div>
              <div>
                <div className="text-xs text-slate-600 mb-1">Parent Model</div>
                <div className="font-mono text-sm text-violet-400">{result.parentBlock.name}</div>
              </div>
              <div>
                <div className="text-xs text-slate-600 mb-1">Attributes</div>
                <div className="flex flex-wrap gap-1">
                  {result.field.attributes.length === 0
                    ? <span className="text-slate-600 text-xs">none</span>
                    : result.field.attributes.map((a) => (
                      <Badge key={a.name} label={a.name} color="bg-amber-900/40 text-amber-300" />
                    ))
                  }
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-600 mb-1">Optional / List</div>
                <div className="flex gap-1">
                  <Badge label={result.field.isOptional ? 'optional' : 'required'} color={result.field.isOptional ? 'bg-slate-800 text-slate-400' : 'bg-emerald-900/40 text-emerald-400'} />
                  {result.field.isList && <Badge label="list" color="bg-violet-900/40 text-violet-400" />}
                </div>
              </div>
            </div>

            {/* Context lines */}
            <div>
              <SectionTitle>Context Lines (±{radius})</SectionTitle>
              <CodeBlock>
                <code className="block text-sm font-mono leading-6">
                  {result.contextLines.map(({ lineNumber, text }) => (
                    <div
                      key={lineNumber}
                      className={`flex ${lineNumber === result.field.lineNumber ? 'bg-amber-500/10 border-l-2 border-amber-400' : ''}`}
                    >
                      <span className="select-none w-10 text-right pr-4 text-slate-600 text-xs leading-6 flex-shrink-0">
                        {lineNumber}
                      </span>
                      <span className={`flex-1 whitespace-pre ${lineNumber === result.field.lineNumber ? 'text-amber-100' : 'text-slate-400'}`}>
                        {text}
                      </span>
                    </div>
                  ))}
                </code>
              </CodeBlock>
            </div>

            {/* Full model */}
            <details className="group">
              <summary className="cursor-pointer text-xs text-slate-500 hover:text-slate-300 transition-colors select-none flex items-center gap-1">
                <span className="group-open:rotate-90 transition-transform inline-block">▶</span>
                Full parent model ({result.parentBlock.fields.length} fields, lines {result.parentBlock.range.start}–{result.parentBlock.range.end})
              </summary>
              <div className="mt-2">
                <CodeBlock>
                  <PrismaHighlight code={result.parentBlock.raw} highlightLine={result.field.lineNumber - result.parentBlock.range.start + 1} />
                </CodeBlock>
              </div>
            </details>
          </div>
        )
      )}
    </div>
  );
}

// ─── Feature 4: Structured JSON Output ────────────────────────────────────────

export function Feature4({ extractor }: Props) {
  const [query, setQuery] = useState('User');
  const [result, setResult] = useState<object | null | 'empty'>('empty');

  const run = () => setResult(extractor.structuredBlock(query) ?? null);

  const allNames = extractor.allBlocks.map((b) => b.name);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-400 leading-relaxed">
        返回完整 AST 结构 + 每个字段的精确行号，含 <code className="text-amber-300 bg-slate-800 px-1 rounded">@id</code>、<code className="text-amber-300 bg-slate-800 px-1 rounded">@unique</code>、<code className="text-amber-300 bg-slate-800 px-1 rounded">@relation</code>、<code className="text-amber-300 bg-slate-800 px-1 rounded">@@index</code> 等所有属性解析结果。
      </p>

      <div className="flex flex-wrap gap-2 mb-1">
        {allNames.slice(0, 8).map((n) => (
          <button key={n} onClick={() => setQuery(n)}
            className="text-xs px-3 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-mono transition-colors">
            {n}
          </button>
        ))}
      </div>

      <QueryInput value={query} onChange={setQuery} placeholder="User" onSubmit={run} label="Parse" />

      {result && result !== 'empty' && (
        result === null ? (
          <div className="text-sm text-red-400 bg-red-950/30 border border-red-900 rounded-lg px-4 py-3">
            Block not found: "<span className="font-mono">{query}</span>"
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <SectionTitle>Structured AST Output</SectionTitle>
              <CopyButton text={JSON.stringify(result, null, 2)} />
            </div>
            <CodeBlock>
              <JsonViewer data={result} />
            </CodeBlock>
          </div>
        )
      )}
    </div>
  );
}

// ─── Feature 5: Model Summary ─────────────────────────────────────────────────

function RelationCard({ rel }: { rel: ModelSummary['relations'][0] }) {
  return (
    <div className="bg-slate-900 rounded-lg border border-slate-800 p-3 space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-sm text-slate-200">{rel.fieldName}</span>
        <div className="flex gap-1">
          {rel.isList && <Badge label="[]" color="bg-violet-900/40 text-violet-400" />}
          {rel.isOptional && <Badge label="?" color="bg-slate-700 text-slate-400" />}
          {rel.onDelete && <Badge label={`onDelete: ${rel.onDelete}`} color="bg-red-900/40 text-red-400" />}
        </div>
      </div>
      <div className="text-xs text-slate-500">
        → <span className="text-emerald-400 font-mono">{rel.relatedModel}</span>
        {rel.fields && (
          <> · fields: <span className="text-sky-300 font-mono">[{rel.fields.join(', ')}]</span></>
        )}
        {rel.references && (
          <> · refs: <span className="text-sky-300 font-mono">[{rel.references.join(', ')}]</span></>
        )}
        {rel.relationName && (
          <> · name: <span className="text-amber-300 font-mono">"{rel.relationName}"</span></>
        )}
      </div>
    </div>
  );
}

function IndexCard({ idx }: { idx: ModelSummary['indexes'][0] }) {
  const colorMap = {
    '@@index': 'bg-blue-900/40 text-blue-300 border-blue-800',
    '@@unique': 'bg-purple-900/40 text-purple-300 border-purple-800',
    '@@id': 'bg-amber-900/40 text-amber-300 border-amber-800',
    '@id': 'bg-amber-900/40 text-amber-300 border-amber-800',
    '@unique': 'bg-purple-900/40 text-purple-300 border-purple-800',
  };
  return (
    <div className={`rounded-lg border px-3 py-2 flex items-center justify-between gap-3 ${colorMap[idx.kind]}`}>
      <span className="font-mono text-xs font-semibold">{idx.kind}</span>
      <span className="font-mono text-xs flex-1">[{idx.fields.join(', ')}]</span>
      {idx.lineNumber && (
        <span className="text-xs opacity-60">L{idx.lineNumber}</span>
      )}
    </div>
  );
}

export function Feature5({ extractor }: Props) {
  const [query, setQuery] = useState('Post');
  const [mode, setMode] = useState<'model' | 'global'>('model');
  const [result, setResult] = useState<ModelSummary | null | 'empty'>('empty');
  const [globalResult, setGlobalResult] = useState<ReturnType<PrismaExtractor['globalSummary']> | null>(null);

  const runModel = () => {
    setMode('model');
    setResult(extractor.modelSummary(query) ?? null);
    setGlobalResult(null);
  };

  const runGlobal = () => {
    setMode('global');
    setGlobalResult(extractor.globalSummary());
    setResult(null);
  };

  const modelNames = extractor.allBlocks.filter((b) => b.kind === 'model').map((b) => b.name);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-400 leading-relaxed">
        一次性汇总某个 model 的所有 <code className="text-amber-300 bg-slate-800 px-1 rounded">@id</code>、<code className="text-amber-300 bg-slate-800 px-1 rounded">@unique</code>、<code className="text-amber-300 bg-slate-800 px-1 rounded">@@index</code>、<code className="text-amber-300 bg-slate-800 px-1 rounded">@relation</code> 语义信息，或生成全局 schema 概览。
      </p>

      <div className="flex flex-wrap gap-2 mb-1">
        {modelNames.map((n) => (
          <button key={n} onClick={() => setQuery(n)}
            className="text-xs px-3 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-mono transition-colors">
            {n}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <QueryInput value={query} onChange={setQuery} placeholder="Post" onSubmit={runModel} label="Analyze Model" />
        <button
          onClick={runGlobal}
          className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
        >
          Global Overview
        </button>
      </div>

      {/* Model summary */}
      {mode === 'model' && result && result !== 'empty' && (
        result === null ? (
          <div className="text-sm text-red-400 bg-red-950/30 border border-red-900 rounded-lg px-4 py-3">
            Model not found: "<span className="font-mono">{query}</span>"
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <h3 className="font-mono text-lg text-slate-100 font-semibold">model {result.name}</h3>
              <Badge label={`${result.fieldCount} fields`} color="bg-slate-800 text-slate-400" />
              <Badge label={`L${result.range.start}–${result.range.end}`} color="bg-slate-800 text-slate-400" />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {/* Primary Key */}
              <div>
                <SectionTitle>Primary Key</SectionTitle>
                {result.primaryKey
                  ? <IndexCard idx={result.primaryKey} />
                  : <div className="text-xs text-slate-600">No primary key found</div>
                }
              </div>

              {/* Unique Constraints */}
              <div>
                <SectionTitle>Unique Constraints ({result.uniqueConstraints.length})</SectionTitle>
                {result.uniqueConstraints.length === 0
                  ? <div className="text-xs text-slate-600">None</div>
                  : <div className="space-y-1">{result.uniqueConstraints.map((u, i) => <IndexCard key={i} idx={u} />)}</div>
                }
              </div>
            </div>

            {/* Indexes */}
            <div>
              <SectionTitle>Indexes ({result.indexes.length})</SectionTitle>
              {result.indexes.length === 0
                ? <div className="text-xs text-slate-600">None</div>
                : <div className="space-y-1">{result.indexes.map((idx, i) => <IndexCard key={i} idx={idx} />)}</div>
              }
            </div>

            {/* Relations */}
            <div>
              <SectionTitle>Relations ({result.relations.length})</SectionTitle>
              {result.relations.length === 0
                ? <div className="text-xs text-slate-600">None</div>
                : <div className="space-y-2">{result.relations.map((r, i) => <RelationCard key={i} rel={r} />)}</div>
              }
            </div>
          </div>
        )
      )}

      {/* Global summary */}
      {mode === 'global' && globalResult && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="bg-violet-900/20 border border-violet-800/40 rounded-xl p-4 text-center">
              <div className="text-3xl font-bold text-violet-300">{globalResult.models.length}</div>
              <div className="text-xs text-slate-500 mt-1">Models</div>
            </div>
            <div className="bg-amber-900/20 border border-amber-800/40 rounded-xl p-4 text-center">
              <div className="text-3xl font-bold text-amber-300">{globalResult.enums.length}</div>
              <div className="text-xs text-slate-500 mt-1">Enums</div>
            </div>
            <div className="bg-emerald-900/20 border border-emerald-800/40 rounded-xl p-4 text-center">
              <div className="text-3xl font-bold text-emerald-300">
                {globalResult.models.reduce((s, m) => s + m.relations.length, 0)}
              </div>
              <div className="text-xs text-slate-500 mt-1">Relations</div>
            </div>
          </div>

          <div className="space-y-2">
            {globalResult.models.map((m) => (
              <div key={m.name} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-slate-100">model {m.name}</span>
                    <Badge label={`${m.fieldCount} fields`} color="bg-slate-800 text-slate-400" />
                  </div>
                  <span className="text-xs text-slate-600 font-mono">L{m.range.start}–{m.range.end}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {m.primaryKey && (
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-amber-900/40 border border-amber-800/40 text-amber-300">
                      {m.primaryKey.kind}({m.primaryKey.fields.join(', ')})
                    </span>
                  )}
                  {m.uniqueConstraints.map((u, i) => (
                    <span key={i} className="text-xs font-mono px-2 py-0.5 rounded bg-purple-900/40 border border-purple-800/40 text-purple-300">
                      {u.kind}({u.fields.join(', ')})
                    </span>
                  ))}
                  {m.indexes.map((idx, i) => (
                    <span key={i} className="text-xs font-mono px-2 py-0.5 rounded bg-blue-900/40 border border-blue-800/40 text-blue-300">
                      {idx.kind}({idx.fields.join(', ')})
                    </span>
                  ))}
                  {m.relations.map((r, i) => (
                    <span key={i} className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-900/40 border border-emerald-800/40 text-emerald-300">
                      →{r.relatedModel}{r.isList ? '[]' : ''}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div>
            <SectionTitle>Enums</SectionTitle>
            <div className="flex flex-wrap gap-3">
              {globalResult.enums.map((e) => (
                <div key={e.name} className="bg-amber-900/10 border border-amber-800/30 rounded-xl p-3">
                  <div className="font-mono text-sm font-semibold text-amber-300 mb-2">enum {e.name}</div>
                  <div className="flex flex-wrap gap-1">
                    {e.values.map((v) => (
                      <span key={v} className="text-xs font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">{v}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
