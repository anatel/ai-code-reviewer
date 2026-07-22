import { lazy, Suspense } from 'react'
import type { SupportedLanguage } from '@ai-code-reviewer/shared'
import { SUPPORTED_LANGUAGES } from '@ai-code-reviewer/shared'

const MonacoEditor = lazy(() => import('@monaco-editor/react'))

interface CodeEditorProps {
  value: string
  language: SupportedLanguage
  onChange: (value: string) => void
  maxBytes: number
}

export function CodeEditor({
  value,
  language,
  onChange,
  maxBytes,
}: CodeEditorProps) {
  const byteSize = new TextEncoder().encode(value).length
  const overLimit = byteSize > maxBytes

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginBottom: '0.5rem',
          fontSize: '0.8125rem',
          color: overLimit ? 'var(--danger)' : 'var(--muted)',
        }}
      >
        <span>{byteSize.toLocaleString()} / {maxBytes.toLocaleString()} bytes</span>
        {overLimit && <span>Exceeds size limit</span>}
      </div>
      <div
        style={{
          border: `1px solid ${overLimit ? 'var(--danger)' : 'var(--border)'}`,
          borderRadius: 8,
          overflow: 'hidden',
        }}
      >
        <Suspense
          fallback={
            <div className="loading" style={{ minHeight: 320 }}>
              <div className="spinner" />
              Loading editor…
            </div>
          }
        >
          <MonacoEditor
            height="360px"
            language={language}
            theme="vs-dark"
            value={value}
            onChange={(v) => onChange(v ?? '')}
            options={{
              minimap: { enabled: false },
              fontSize: 14,
              scrollBeyondLastLine: false,
              wordWrap: 'on',
            }}
          />
        </Suspense>
      </div>
    </div>
  )
}

export function LanguageSelect({
  value,
  onChange,
}: {
  value: SupportedLanguage
  onChange: (v: SupportedLanguage) => void
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as SupportedLanguage)}
    >
      {SUPPORTED_LANGUAGES.map((lang) => (
        <option key={lang} value={lang}>
          {lang}
        </option>
      ))}
    </select>
  )
}
