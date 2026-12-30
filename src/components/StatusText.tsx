import { AlertCircle, AlertTriangle, CheckCircle2, Clock, Info, MinusCircle } from 'lucide-react';
import type { ChecklistStatus, SeverityLevel } from '../types/audit.ts';

export function SeverityText({ severity }: { severity: SeverityLevel }) {
  if (severity === 'Critical') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-400 whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        Critical
      </span>
    );
  }
  if (severity === 'High') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-400 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        High
      </span>
    );
  }
  if (severity === 'Medium') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 whitespace-nowrap">
        <Info className="w-3.5 h-3.5 shrink-0" />
        Medium
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 whitespace-nowrap">
      <MinusCircle className="w-3.5 h-3.5 shrink-0" />
      Low
    </span>
  );
}

export function ChecklistStatusText({
  status,
  manuallyReviewed,
}: {
  status: ChecklistStatus;
  manuallyReviewed?: boolean;
}) {
  if (manuallyReviewed) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2DD4BF] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Passed (Reviewed)
      </span>
    );
  }
  if (status === 'Passed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Passed
      </span>
    );
  }
  if (status === 'Failed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-400 whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        Failed
      </span>
    );
  }
  if (status === 'Needs Attention') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        Needs Attention
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      Not Tested
    </span>
  );
}

export function EmptyAuditState({
  title,
  description,
  onStartAudit,
}: {
  title: string;
  description: string;
  onStartAudit: () => void;
}) {
  return (
    <div className="bg-[#0E2238] border border-white/10 rounded-xl p-10 text-center max-w-xl mx-auto mt-8">
      <h2 className="font-display text-lg font-semibold text-white">{title}</h2>
      <p className="text-sm text-slate-300 mt-2 leading-relaxed">{description}</p>
      <button
        type="button"
        onClick={onStartAudit}
        className="mt-5 px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
      >
        Analyse a Website
      </button>
    </div>
  );
}
