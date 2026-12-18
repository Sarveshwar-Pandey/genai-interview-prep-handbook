import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { CodeBlock } from './CodeBlock';
import { MermaidDiagram } from './MermaidDiagram';

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

export function extractHeadings(markdown: string): TocHeading[] {
  const headings: TocHeading[] = [];
  let inCodeBlock = false;
  for (const line of markdown.split('\n')) {
    if (line.trim().startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;
    const m2 = line.match(/^##\s+(.+)$/);
    if (m2) {
      const text = m2[1].replace(/[`*_]/g, '').trim();
      headings.push({ id: slugifyHeading(text), text, level: 2 });
      continue;
    }
    const m3 = line.match(/^###\s+(.+)$/);
    if (m3) {
      const text = m3[1].replace(/[`*_]/g, '').trim();
      headings.push({ id: slugifyHeading(text), text, level: 3 });
    }
  }
  return headings;
}

function getTextFromNode(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(getTextFromNode).join('');
  if (React.isValidElement(node)) {
    const props = node.props as { children?: React.ReactNode };
    return getTextFromNode(props.children);
  }
  return '';
}

export const MarkdownRenderer: React.FC<{ content: string }> = ({ content }) => {
  return (
    <div className="docs-prose prose prose-slate dark:prose-invert max-w-none prose-headings:scroll-mt-24 prose-headings:font-semibold prose-a:text-indigo-600 dark:prose-a:text-indigo-400 prose-a:no-underline hover:prose-a:underline prose-code:before:content-none prose-code:after:content-none prose-blockquote:border-l-indigo-500 prose-blockquote:bg-slate-50 dark:prose-blockquote:bg-slate-900/60 prose-blockquote:py-1 prose-blockquote:px-4 prose-blockquote:rounded-r-md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          h2: ({ children }) => {
            const text = getTextFromNode(children);
            const id = slugifyHeading(text);
            return (
              <h2
                id={id}
                className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 mt-10 mb-4 pb-2 border-b border-slate-200 dark:border-slate-800"
              >
                {children}
              </h2>
            );
          },
          h3: ({ children }) => {
            const text = getTextFromNode(children);
            const id = slugifyHeading(text);
            return (
              <h3
                id={id}
                className="text-lg font-semibold text-slate-900 dark:text-slate-100 mt-7 mb-3"
              >
                {children}
              </h3>
            );
          },
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children }) => {
            const match = /language-(\w+)/.exec(className || '');
            const raw = String(children).replace(/\n$/, '');
            const isBlock = Boolean(match) || raw.includes('\n');

            if (!isBlock) {
              return (
                <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800/90 text-indigo-700 dark:text-indigo-300 text-[0.85em] font-mono border border-slate-200/70 dark:border-slate-700/70">
                  {children}
                </code>
              );
            }

            const lang = match ? match[1] : 'text';
            if (lang === 'mermaid') {
              return <MermaidDiagram chart={raw} />;
            }
            return <CodeBlock code={raw} language={lang} />;
          },
          table: ({ children }) => (
            <div className="my-5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="!my-0">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-slate-50 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200">
              {children}
            </thead>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
