import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Download, RotateCcw } from 'lucide-react';
import { MAINTENANCE_TASKS } from '../data/systemData';
import { MaintenanceCadence } from '../types/system';

interface MaintenanceViewProps {
  completedTasks: Record<string, string>; // taskId -> ISO date completed
  onToggleTask: (taskId: string) => void;
  onResetTasks: () => void;
}

const CADENCES: ('All' | MaintenanceCadence)[] = [
  'All',
  'Weekly',
  'Monthly',
  'Quarterly',
  'Annual',
  'End-of-Life',
];

export const MaintenanceView: React.FC<MaintenanceViewProps> = ({
  completedTasks,
  onToggleTask,
  onResetTasks,
}) => {
  const [cadence, setCadence] = useState<'All' | MaintenanceCadence>('All');
  const [expandedId, setExpandedId] = useState<string | null>('m-7');

  const filtered = useMemo(
    () =>
      cadence === 'All'
        ? MAINTENANCE_TASKS
        : MAINTENANCE_TASKS.filter((t) => t.cadence === cadence),
    [cadence]
  );

  const doneCount = MAINTENANCE_TASKS.filter((t) => Boolean(completedTasks[t.id])).length;
  const pct = Math.round((doneCount / MAINTENANCE_TASKS.length) * 100);

  const handleExportLog = () => {
    const header = ['Cadence', 'Component', 'Task', 'Est Min', 'Pro Required', 'Completed Date', 'Acceptance Criteria'];
    const lines = MAINTENANCE_TASKS.map((t) =>
      [
        t.cadence,
        t.component,
        t.task,
        t.estimatedMin,
        t.requiresPro ? 'Yes' : 'No',
        completedTasks[t.id] || 'Pending',
        t.acceptanceCriteria,
      ]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [header.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'airsafe-home-maintenance-log.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Progress & Controls */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Deliverable 6 · Calibration, Testing &amp; Maintenance Plan
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Track inspection completion locally in your browser. Export CSV periodically for household safety records.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportLog}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#0F766E] text-white hover:bg-[#0D5E58] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export Log CSV
            </button>
            <button
              type="button"
              onClick={onResetTasks}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F1F5F9] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Checks
            </button>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-[#E2E8F0]">
          <div className="flex justify-between text-xs mb-1.5">
            <span className="font-medium text-[#0F172A]">Checklist Progress</span>
            <span className="font-mono tabular-nums text-[#0F766E]">
              {doneCount} / {MAINTENANCE_TASKS.length} completed ({pct}%)
            </span>
          </div>
          <div className="h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0F766E] transition-transform origin-left duration-300"
              style={{ transform: `scaleX(${pct / 100})` }}
            />
          </div>
        </div>
      </section>

      {/* Cadence filter + expandable checklist */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap gap-1.5">
          {CADENCES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCadence(c)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                cadence === c
                  ? 'bg-[#0F766E] text-white border-[#0F766E]'
                  : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#F1F5F9]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="divide-y divide-[#E2E8F0]">
          {filtered.map((task) => {
            const doneDate = completedTasks[task.id];
            const isExpanded = expandedId === task.id;
            return (
              <div key={task.id} className={doneDate ? 'bg-[#F8FAFC]/60' : 'bg-white'}>
                <div className="flex items-start gap-3 px-4 py-3.5 hover:bg-[#F8FAFC] transition-colors">
                  <input
                    type="checkbox"
                    aria-label={`Mark ${task.task} complete`}
                    checked={Boolean(doneDate)}
                    onChange={() => onToggleTask(task.id)}
                    className="mt-1 accent-[#0F766E] w-4 h-4 shrink-0 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : task.id)}
                    className="flex-1 text-left cursor-pointer"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className={`text-sm font-semibold ${doneDate ? 'line-through text-[#64748B]' : 'text-[#0F172A]'}`}>
                        {task.task}
                      </div>
                      <div className="text-[11px] font-mono text-[#64748B] whitespace-nowrap tabular-nums">
                        {task.cadence} · ~{task.estimatedMin} min
                        {doneDate ? ` · Done ${doneDate}` : ''}
                      </div>
                    </div>
                    <div className="text-xs text-[#475569] mt-0.5">
                      {task.component}
                      {task.requiresPro && (
                        <span className="ml-2 text-[#B45309] font-medium">
                          · Licensed professional recommended
                        </span>
                      )}
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label="Toggle procedure details"
                    onClick={() => setExpandedId(isExpanded ? null : task.id)}
                    className="p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="px-11 pb-4 pt-1 text-xs space-y-2 border-t border-[#F1F5F9] bg-[#F8FAFC]">
                    <div>
                      <span className="font-semibold text-[#0F172A]">Procedure: </span>
                      <span className="text-[#334155] leading-relaxed">{task.procedure}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#0F766E]">Acceptance Criteria: </span>
                      <span className="font-mono text-[#334155]">{task.acceptanceCriteria}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
