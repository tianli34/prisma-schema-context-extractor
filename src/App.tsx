import { useState, useMemo } from 'react';
import { PrismaExtractor } from './lib/prisma-extractor';
import { SAMPLE_SCHEMA } from './lib/sample-schema';
import { PrismaHighlight } from './components/PrismaHighlight';
import { Feature1, Feature2, Feature3, Feature4, Feature5 } from './components/FeaturePanel';

const FEATURES = [
  {
    id: 1,
    title: '精确块抽取',
    subtitle: 'Block Extraction',
    icon: '⬜',
    description: '按名称精确提取 model / enum / type 块，仅返回目标块本身（不含依赖），保留原始文本及行号',
    color: 'violet',
  },
  {
    id: 2,
    title: '依赖自动补全',
    subtitle: 'Dependency Resolution',
    icon: '🔗',
    description: '自动附带引用的 enum 和关联 model（精简版），确保 Agent 上下文完整',
    color: 'emerald',
  },
  {
    id: 3,
    title: '字段精确定位',
    subtitle: 'Field Location',
    icon: '🎯',
    description: '通过 Model.field 定位字段，返回定义行 + 上下文 + 完整 model 块',
    color: 'sky',
  },
  {
    id: 4,
    title: '结构化 AST 输出',
    subtitle: 'Structured JSON / AST',
    icon: '{}',
    description: '返回完整字段列表、所有属性解析结果及精确起止行号',
    color: 'amber',
  },
  {
    id: 5,
    title: '语义信息汇总',
    subtitle: 'Semantic Index / Relation Summary',
    icon: '📊',
    description: '一次性列出 @id / @unique / @@index / @relation 信息，支持全局概览',
    color: 'rose',
  },
] as const;

type FeatureId = 1 | 2 | 3 | 4 | 5;

const COLOR_MAP = {
  violet: {
    tab: 'bg-violet-600 text-white',
    tabHover: 'hover:bg-violet-900/30 hover:text-violet-300',
    tabInactive: 'text-slate-500',
    border: 'border-violet-500/40',
    glow: 'shadow-violet-500/10',
    icon: 'bg-violet-600/20 text-violet-400',
    badge: 'bg-violet-900/30 text-violet-400',
  },
  emerald: {
    tab: 'bg-emerald-600 text-white',
    tabHover: 'hover:bg-emerald-900/30 hover:text-emerald-300',
    tabInactive: 'text-slate-500',
    border: 'border-emerald-500/40',
    glow: 'shadow-emerald-500/10',
    icon: 'bg-emerald-600/20 text-emerald-400',
    badge: 'bg-emerald-900/30 text-emerald-400',
  },
  sky: {
    tab: 'bg-sky-600 text-white',
    tabHover: 'hover:bg-sky-900/30 hover:text-sky-300',
    tabInactive: 'text-slate-500',
    border: 'border-sky-500/40',
    glow: 'shadow-sky-500/10',
    icon: 'bg-sky-600/20 text-sky-400',
    badge: 'bg-sky-900/30 text-sky-400',
  },
  amber: {
    tab: 'bg-amber-600 text-white',
    tabHover: 'hover:bg-amber-900/30 hover:text-amber-300',
    tabInactive: 'text-slate-500',
    border: 'border-amber-500/40',
    glow: 'shadow-amber-500/10',
    icon: 'bg-amber-600/20 text-amber-400',
    badge: 'bg-amber-900/30 text-amber-400',
  },
  rose: {
    tab: 'bg-rose-600 text-white',
    tabHover: 'hover:bg-rose-900/30 hover:text-rose-300',
    tabInactive: 'text-slate-500',
    border: 'border-rose-500/40',
    glow: 'shadow-rose-500/10',
    icon: 'bg-rose-600/20 text-rose-400',
    badge: 'bg-rose-900/30 text-rose-400',
  },
};

function SchemaViewer({ schema, onClose }: { schema: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-slate-950 border border-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
            <div className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
            <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
            <span className="ml-2 text-sm text-slate-400 font-mono">schema.prisma</span>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-200 text-xl transition-colors">✕</button>
        </div>
        <div className="overflow-auto flex-1 p-4">
          <PrismaHighlight code={schema} />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [activeFeature, setActiveFeature] = useState<FeatureId>(1);
  const [customSchema, setCustomSchema] = useState('');
  const [showSchemaModal, setShowSchemaModal] = useState(false);
  const [showSchemaEditor, setShowSchemaEditor] = useState(false);
  const [editorValue, setEditorValue] = useState('');

  const schema = customSchema || SAMPLE_SCHEMA;
  const extractor = useMemo(() => new PrismaExtractor(schema), [schema]);

  const activeFeatureData = FEATURES.find((f) => f.id === activeFeature)!;
  const colors = COLOR_MAP[activeFeatureData.color];

  const totalBlocks = extractor.allBlocks.length;
  const modelCount = extractor.allBlocks.filter((b) => b.kind === 'model').length;
  const enumCount = extractor.allBlocks.filter((b) => b.kind === 'enum').length;

  const handleApplySchema = () => {
    try {
      setCustomSchema(editorValue);
      setShowSchemaEditor(false);
    } catch (_) {
      // keep whatever was typed
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center text-sm font-bold">
                P
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-100 leading-none">Prisma Schema Extractor</div>
                <div className="text-xs text-slate-500 leading-none mt-0.5">Agent-ready schema intelligence tool</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-3 text-xs text-slate-500 mr-2">
                <span className="px-2 py-1 bg-slate-800 rounded font-mono">{modelCount} models</span>
                <span className="px-2 py-1 bg-slate-800 rounded font-mono">{enumCount} enums</span>
              </div>
              <button
                onClick={() => setShowSchemaModal(true)}
                className="text-xs px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors font-mono"
              >
                View Schema
              </button>
              <button
                onClick={() => { setEditorValue(schema); setShowSchemaEditor(true); }}
                className="text-xs px-3 py-1.5 bg-violet-700 hover:bg-violet-600 text-white rounded-lg transition-colors"
              >
                Custom Schema
              </button>
              {customSchema && (
                <button
                  onClick={() => setCustomSchema('')}
                  className="text-xs px-3 py-1.5 bg-red-900/40 hover:bg-red-900/60 text-red-400 rounded-lg transition-colors"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Hero */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-100 mb-1">Schema Extraction Engine</h1>
          <p className="text-slate-500 text-sm">
            从 <code className="text-violet-300 bg-slate-800 px-1.5 py-0.5 rounded font-mono">schema.prisma</code> 中精准抽取代码片段，为 AI Agent 提供结构化上下文 · 当前共解析 <span className="text-slate-300 font-mono">{totalBlocks}</span> 个块
          </p>
        </div>

        {/* Feature tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2 scrollbar-none">
          {FEATURES.map((f) => {
            const c = COLOR_MAP[f.color];
            const isActive = activeFeature === f.id;
            return (
              <button
                key={f.id}
                onClick={() => setActiveFeature(f.id as FeatureId)}
                className={`flex-shrink-0 flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-all border ${
                  isActive
                    ? `${c.tab} border-transparent shadow-lg ${c.glow}`
                    : `border-slate-800 text-slate-500 hover:text-slate-300 hover:border-slate-700 hover:bg-slate-900`
                }`}
              >
                <span className="text-base">{f.icon}</span>
                <span className="hidden sm:inline">{f.title}</span>
                <span className="sm:hidden font-mono text-xs">F{f.id}</span>
              </button>
            );
          })}
        </div>

        {/* Active feature panel */}
        <div className={`bg-slate-900 border rounded-2xl shadow-xl ${colors.border} overflow-hidden`}>
          {/* Panel header */}
          <div className="px-6 py-5 border-b border-slate-800">
            <div className="flex items-start gap-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0 ${colors.icon}`}>
                {activeFeatureData.icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-semibold text-slate-100">{activeFeatureData.title}</h2>
                  <span className="text-xs font-mono text-slate-500 bg-slate-800 px-2 py-0.5 rounded">
                    Feature {activeFeatureData.id}
                  </span>
                  <span className={`text-xs font-mono px-2 py-0.5 rounded ${colors.badge}`}>
                    {activeFeatureData.subtitle}
                  </span>
                </div>
                <p className="text-sm text-slate-500 mt-1">{activeFeatureData.description}</p>
              </div>
            </div>
          </div>

          {/* Panel body */}
          <div className="p-6">
            {activeFeature === 1 && <Feature1 extractor={extractor} />}
            {activeFeature === 2 && <Feature2 extractor={extractor} />}
            {activeFeature === 3 && <Feature3 extractor={extractor} />}
            {activeFeature === 4 && <Feature4 extractor={extractor} />}
            {activeFeature === 5 && <Feature5 extractor={extractor} />}
          </div>
        </div>

        {/* Quick reference */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {FEATURES.map((f) => {
            const c = COLOR_MAP[f.color];
            const isActive = activeFeature === f.id;
            return (
              <button
                key={f.id}
                onClick={() => setActiveFeature(f.id as FeatureId)}
                className={`text-left p-4 rounded-xl border transition-all ${
                  isActive
                    ? `${c.border} bg-slate-900`
                    : 'border-slate-800 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm mb-2 ${c.icon}`}>
                  {f.icon}
                </div>
                <div className="text-xs font-semibold text-slate-200 mb-1">{f.title}</div>
                <div className="text-xs text-slate-600 leading-relaxed">{f.description.slice(0, 60)}…</div>
              </button>
            );
          })}
        </div>

        {/* TypeScript API reference */}
        <div className="mt-8 bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
            <span className="text-xs bg-slate-800 text-slate-500 px-2 py-0.5 rounded font-mono">TypeScript API</span>
            快速参考
          </h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { call: 'extractor.extractBlockOnly("model Post")', desc: '精确块抽取（不含依赖）' },
              { call: 'extractor.extractByQuery("Post")', desc: '名称匹配 + 自动补全依赖' },
              { call: 'result.rawText', desc: '返回原始文本片段' },
              { call: 'result.dependencyBlocks', desc: '自动解析的依赖块' },
              { call: 'extractor.locateField("User.email", 3)', desc: '字段定位 + ±3 行上下文' },
              { call: 'extractor.structuredBlock("Post")', desc: '完整 AST + 行号' },
              { call: 'extractor.modelSummary("Post")', desc: '索引 / 关系语义汇总' },
              { call: 'extractor.globalSummary()', desc: '全局 schema 概览' },
              { call: 'result.all[0].range', desc: '{ start: number, end: number }' },
            ].map(({ call, desc }) => (
              <div key={call} className="bg-slate-950 rounded-lg p-3 border border-slate-800">
                <code className="text-xs text-violet-300 block mb-1 break-all">{call}</code>
                <span className="text-xs text-slate-600">{desc}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Schema viewer modal */}
      {showSchemaModal && (
        <SchemaViewer schema={schema} onClose={() => setShowSchemaModal(false)} />
      )}

      {/* Schema editor modal */}
      {showSchemaEditor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-950 border border-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <span className="text-sm font-medium text-slate-300">Custom Schema Editor</span>
              <button onClick={() => setShowSchemaEditor(false)} className="text-slate-500 hover:text-slate-200 text-xl transition-colors">✕</button>
            </div>
            <textarea
              className="flex-1 bg-slate-950 font-mono text-sm text-slate-200 p-5 resize-none focus:outline-none min-h-0"
              value={editorValue}
              onChange={(e) => setEditorValue(e.target.value)}
              placeholder="Paste your schema.prisma content here…"
              spellCheck={false}
            />
            <div className="flex items-center justify-between px-5 py-4 border-t border-slate-800 gap-3">
              <span className="text-xs text-slate-600">Paste any valid Prisma schema content</span>
              <div className="flex gap-2">
                <button onClick={() => setShowSchemaEditor(false)}
                  className="px-4 py-2 text-sm bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors">
                  Cancel
                </button>
                <button onClick={handleApplySchema}
                  className="px-4 py-2 text-sm bg-violet-600 hover:bg-violet-500 text-white rounded-lg transition-colors">
                  Apply Schema
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
