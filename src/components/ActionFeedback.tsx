import { CheckCircle2, CircleAlert, LoaderCircle } from 'lucide-react';

type ActionFeedbackProps = {
  pending?: string;
  message?: string;
  error?: boolean;
  className?: string;
};

/** Feedback stays beside its action and announces changes without moving focus. */
export function ActionFeedback({ pending, message, error = false, className = '' }: ActionFeedbackProps) {
  const content = pending || message;
  return <div className={className} aria-live={error ? 'assertive' : 'polite'} aria-atomic="true" role={error ? 'alert' : 'status'}>
    {content && <div className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium ${error ? 'border-red-200 bg-red-50 text-[#8B1E24] dark:border-red-900 dark:bg-red-950/40 dark:text-red-200' : pending ? 'border-[#CBD5E1] bg-[#F8FAFC] text-[#0B2240] dark:border-[#1E3A5F] dark:bg-[#102339] dark:text-white' : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'}`}>
      {pending ? <LoaderCircle className="mt-0.5 size-4 shrink-0 animate-spin" aria-hidden="true" /> : error ? <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
      <span>{content}</span>
    </div>}
  </div>;
}
