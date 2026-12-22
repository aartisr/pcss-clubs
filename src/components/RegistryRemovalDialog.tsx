import React, { useEffect, useRef } from 'react';

interface Props {
  name: string;
  kind: 'school' | 'club';
  shared: boolean;
  dependentClubs: number;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function RegistryRemovalDialog({ name, kind, shared, dependentClubs, busy, onCancel, onConfirm }: Props) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cancelRef.current?.focus();
    return () => { if (previousFocus?.isConnected) previousFocus.focus(); };
  }, []);
  const verb = shared ? 'Archive' : 'Delete';
  const title = `${verb} ${name}?`;
  const consequence = shared
    ? `This ${kind} will disappear from the directory and public pages. Its record and page layout are kept, and it can be restored as a draft.`
    : `This removes the ${kind} and its local page layout from this browser. This cannot be undone.`;

  return <div className="fixed inset-0 z-[60] grid place-items-center bg-[#071120]/70 p-4" onPointerDown={(event) => event.stopPropagation()}>
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="registry-remove-title"
      aria-describedby="registry-remove-description"
      onKeyDown={(event) => {
        if (event.key === 'Escape') { event.stopPropagation(); if (!busy) onCancel(); }
        if (event.key === 'Tab') {
          if (event.shiftKey && document.activeElement === cancelRef.current) { event.preventDefault(); confirmRef.current?.focus(); }
          else if (!event.shiftKey && document.activeElement === confirmRef.current) { event.preventDefault(); cancelRef.current?.focus(); }
        }
      }}
      className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#0E1C33]"
    >
      <h3 id="registry-remove-title" className="font-display text-xl font-bold text-[#0B2240] dark:text-white">{title}</h3>
      <p id="registry-remove-description" className="mt-3 text-sm leading-6 text-[#475569] dark:text-slate-300">{consequence}</p>
      {kind === 'school' && dependentClubs > 0 && <p className="mt-3 rounded-lg bg-[#FFF8E6] p-3 text-sm text-[#563B12]">{shared ? `Archive its ${dependentClubs} active clubs first.` : `Its ${dependentClubs} clubs will also be deleted from this browser.`}</p>}
      <div className="mt-6 flex justify-end gap-3">
        <button ref={cancelRef} type="button" onClick={onCancel} disabled={busy} className="rounded-lg border border-[#CBD5E1] px-4 py-2 text-sm font-semibold text-[#0B2240] disabled:opacity-50 dark:text-white">Keep {kind}</button>
        <button ref={confirmRef} type="button" onClick={onConfirm} disabled={busy || (shared && kind === 'school' && dependentClubs > 0)} className="rounded-lg bg-[#8B1E24] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? `${verb}ing…` : `${verb} ${kind}`}</button>
      </div>
    </div>
  </div>;
}
