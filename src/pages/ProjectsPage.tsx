import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Clock, FolderKanban, FolderTree, Rocket, ShieldAlert, TestTube2, Activity } from 'lucide-react';
import { ALL_PROJECTS } from '../content';
import { DifficultyBadge } from '../components/Badge';
import { MermaidDiagram } from '../components/MermaidDiagram';
import { CodeBlock } from '../components/CodeBlock';

export const ProjectsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [levelFilter, setLevelFilter] = useState<string>('All');

  const filtered = useMemo(() => {
    if (levelFilter === 'All') return ALL_PROJECTS;
    return ALL_PROJECTS.filter((p) => p.difficulty === levelFilter);
  }, [levelFilter]);

  const selectedId = searchParams.get('id') || filtered[0]?.id || ALL_PROJECTS[0]?.id;
  const activeProject =
    ALL_PROJECTS.find((p) => p.id === selectedId) || filtered[0] || ALL_PROJECTS[0];

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <header className="pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 mb-1.5">
          <FolderKanban className="w-4 h-4" />
          Project-Based Learning
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Real-World Generative AI Projects
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-3xl">
          Production-grade architectural blueprints from Beginner chatbots to Senior multi-tenant
          RAG, multi-agent orchestration, MCP assistants, and end-to-end LLMOps platforms.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {(['All', 'Beginner', 'Intermediate', 'Advanced', 'Senior'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border cursor-pointer ${
                levelFilter === lvl
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-indigo-600 dark:border-indigo-600'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </header>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Project Selector */}
        <div className="lg:col-span-4 space-y-2 max-h-[80vh] overflow-y-auto pr-1">
          {filtered.map((proj) => {
            const active = activeProject?.id === proj.id;
            return (
              <button
                key={proj.id}
                type="button"
                onClick={() => setSearchParams({ id: proj.id })}
                className={`w-full text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <DifficultyBadge level={proj.difficulty} />
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                    <Clock className="w-3 h-3" /> ~{proj.estimatedHours}h
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {proj.title}
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                  {proj.summary}
                </p>
              </button>
            );
          })}
        </div>

        {/* Project Blueprint */}
        {activeProject && (
          <div className="lg:col-span-8 space-y-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-6 bg-white dark:bg-slate-900/40 space-y-6">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <DifficultyBadge level={activeProject.difficulty} />
                  <span className="text-xs text-slate-500">
                    Estimated build time: {activeProject.estimatedHours} hours
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                  {activeProject.title}
                </h2>
                <p className="mt-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activeProject.problemStatement}
                </p>
              </div>

              {/* Requirements */}
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Functional &amp; Non-Functional Requirements
                </h3>
                <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                  {activeProject.requirements.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>

              {/* Architecture Diagram */}
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  System Architecture
                </h3>
                <MermaidDiagram chart={activeProject.architectureMermaid} />
              </div>

              {/* Tech Stack */}
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Technology Selection &amp; Justification
                </h3>
                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Technology</th>
                        <th className="px-3 py-2 font-semibold">Role</th>
                        <th className="px-3 py-2 font-semibold">Engineering Justification</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {activeProject.techStack.map((t, i) => (
                        <tr key={i}>
                          <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-white">
                            {t.name}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400">{t.role}</td>
                          <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                            {t.justification}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Folder Structure */}
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 mb-2">
                  <FolderTree className="w-4 h-4 text-indigo-500" />
                  Recommended Folder Structure
                </h3>
                <CodeBlock code={activeProject.folderStructure} language="bash" title="Repository Layout" />
              </div>

              {/* Implementation Steps */}
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                  Implementation Steps &amp; Core Code
                </h3>
                <div className="space-y-5">
                  {activeProject.implementationSteps.map((step, i) => (
                    <div key={i} className="pl-4 border-l-2 border-indigo-500/50">
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Step {i + 1}: {step.title}
                      </h4>
                      <p className="mt-1 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                        {step.description}
                      </p>
                      {step.code && (
                        <CodeBlock
                          code={step.code}
                          language={step.language || 'python'}
                          title={step.title}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Testing, Deployment, Monitoring */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 mb-1.5">
                    <TestTube2 className="w-3.5 h-3.5 text-emerald-500" /> Testing
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    {activeProject.testingStrategy}
                  </p>
                </div>
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 mb-1.5">
                    <Rocket className="w-3.5 h-3.5 text-indigo-500" /> Deployment
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    {activeProject.deploymentStrategy}
                  </p>
                </div>
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 mb-1.5">
                    <Activity className="w-3.5 h-3.5 text-amber-500" /> Monitoring
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    {activeProject.monitoringStrategy}
                  </p>
                </div>
              </div>

              {/* Challenges & Improvements */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-lg border border-amber-200/70 dark:border-amber-900/50 bg-amber-50/30 dark:bg-amber-950/20">
                  <div className="font-semibold text-amber-800 dark:text-amber-400 flex items-center gap-1.5 mb-2">
                    <ShieldAlert className="w-3.5 h-3.5" /> Common Technical Challenges
                  </div>
                  <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 list-disc pl-4">
                    {activeProject.challenges.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="font-semibold text-slate-900 dark:text-white mb-2">
                    Production Extensions &amp; Improvements
                  </div>
                  <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 list-disc pl-4">
                    {activeProject.improvements.map((imp, i) => (
                      <li key={i}>{imp}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
