import React, { useEffect, useId, useState } from 'react';
import mermaid from 'mermaid';
import { useApp } from '../context/AppContext';

interface MermaidDiagramProps {
  chart: string;
}

export const MermaidDiagram: React.FC<MermaidDiagramProps> = ({ chart }) => {
  const { darkMode } = useApp();
  const rawId = useId().replace(/:/g, '');
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;

    const renderDiagram = async () => {
      try {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'loose',
          theme: darkMode ? 'dark' : 'neutral',
          fontFamily: 'Inter, system-ui, sans-serif',
          flowchart: { curve: 'basis', padding: 14 },
        });
        const { svg: rendered } = await mermaid.render(`mermaid-${rawId}`, chart.trim());
        if (!cancelled) {
          setSvg(rendered);
          setError(false);
        }
      } catch {
        if (!cancelled) {
          setError(true);
        }
      }
    };

    renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [chart, darkMode, rawId]);

  if (error) {
    return (
      <div className="my-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-4 overflow-x-auto">
        <div className="text-xs font-medium text-slate-500 mb-2 uppercase tracking-wider">
          Architecture Diagram
        </div>
        <pre className="text-xs font-mono text-slate-700 dark:text-slate-300 whitespace-pre">
          {chart.trim()}
        </pre>
      </div>
    );
  }

  return (
    <div className="my-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 overflow-x-auto">
      <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
        Architecture & Flow Diagram
      </div>
      <div
        className="flex justify-center [&_svg]:max-w-full [&_svg]:h-auto"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  );
};
