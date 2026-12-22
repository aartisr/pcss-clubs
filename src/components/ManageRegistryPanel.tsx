import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useRegistry } from '../context/RegistryContext';
import { type Campus, type Club } from '../data/registry';
import { sendRegistryCommand } from '../data/registryApi';
import { normalizeSlug } from '../data/registryModel';
import { buildCampusPath, buildClubPath } from '../middleware/tenantRouting';
import { usePagedClubs } from '../hooks/usePagedClubs';
import { useRegistryAdmin } from '../hooks/useRegistryAdmin';
import { RegistryFields } from './RegistryFields';
import { editableRegistryDraft } from '../shared/registryEditableFields';
import { RegistryRemovalDialog } from './RegistryRemovalDialog';
import { ActionFeedback } from './ActionFeedback';

type Kind = 'school' | 'club';
type RecordItem = (Campus | Club) & { version?: number; status?: 'draft' | 'published' | 'archived' };
type RecentArchive = { id: string; name: string; kind: Kind; version: number };

export function ManageRegistryPanel({ onBusyChange }: { onBusyChange?: (busy: boolean) => void } = {}) {
  const { campuses, clubs, updateCampus, deleteCampus, updateClub, deleteClub, resetAllRegistry, databaseMode, registryComplete, refreshFromServer } = useRegistry();
  useEffect(() => { if (databaseMode && !registryComplete) void refreshFromServer().catch(() => {}); }, [databaseMode, registryComplete, refreshFromServer]);
  const location = useLocation();
  const navigate = useNavigate();
  const isAdmin = useRegistryAdmin(databaseMode);
  const [kind, setKind] = useState<Kind>('club');
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());
  const [visibleCount, setVisibleCount] = useState(40);
  const [selectedId, setSelectedId] = useState('');
  const [draft, setDraft] = useState<Record<string, unknown> | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null);
  const [feedbackAction, setFeedbackAction] = useState<'save' | 'publish' | 'other' | null>(null);
  const [busyAction, setBusyAction] = useState<'save' | 'publish' | 'archive' | 'restore' | 'reset' | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [archivedSchools, setArchivedSchools] = useState<Campus[]>([]);
  const [archivedSchoolError, setArchivedSchoolError] = useState('');
  const [pendingRemoval, setPendingRemoval] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { onBusyChange?.(busy); return () => onBusyChange?.(false); }, [busy, onBusyChange]);
  const [recentArchive, setRecentArchive] = useState<RecentArchive | null>(null);

  const archivedClubs = usePagedClubs(databaseMode && showArchived && kind === 'club', { status: 'archived', query }, undefined, 40);
  useEffect(() => {
    if (!databaseMode || !showArchived || kind !== 'school' || !isAdmin) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ view: 'schools', status: 'archived', limit: '100' });
    void fetch(`/api/registry?${params}`, { credentials: 'same-origin', signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not load archived schools.');
        if (!controller.signal.aborted) { setArchivedSchools(result.items ?? []); setArchivedSchoolError(''); }
      })
      .catch((error) => { if (!controller.signal.aborted) setArchivedSchoolError(error instanceof Error ? error.message : 'Could not load archived schools.'); });
    return () => controller.abort();
  }, [databaseMode, showArchived, kind, isAdmin]);
  useEffect(() => setVisibleCount(40), [kind, showArchived, deferredQuery]);

  const items: RecordItem[] = showArchived
    ? kind === 'club' ? archivedClubs.items : archivedSchools
    : kind === 'club' ? clubs : campuses;
  const campusNames = useMemo(() => new Map(campuses.map((campus) => [campus.slug, campus.name])), [campuses]);
  const matches = useMemo(() => showArchived && kind === 'club' ? items : items.filter((item) => {
    if (!deferredQuery) return true;
    const campusName = kind === 'club' ? campusNames.get((item as Club).campusSlug) ?? '' : '';
    return `${item.name} ${item.slug} ${campusName} ${kind === 'club' ? (item as Club).category : ''}`.toLowerCase().includes(deferredQuery);
  }), [items, showArchived, kind, campusNames, deferredQuery]);
  const visibleItems = showArchived && kind === 'club' ? matches : matches.slice(0, visibleCount);
  const selected = matches.find((item) => item.id === selectedId) ?? matches[0];
  const dependentClubs = kind === 'school' && selected ? clubs.filter((club) => club.campusSlug === selected.slug).length : 0;
  const canRemove = !databaseMode || isAdmin || (kind === 'club' && selected?.status === 'draft');

  useEffect(() => {
    setSelectedId(selected?.id ?? '');
    setDraft(selected ? editableRegistryDraft(kind, selected) : null);
  }, [kind, selected?.id, selected?.version]);

  const changeKind = (next: Kind) => {
    setKind(next); setQuery(''); setSelectedId(''); setShowArchived(false); setFeedback(null);
  };
  const chooseRecord = (id: string) => {
    if (selected && draft && JSON.stringify(draft) !== JSON.stringify(editableRegistryDraft(kind, selected)) && !window.confirm('Discard unsaved changes to this record?')) return;
    setSelectedId(id); setFeedback(null);
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || !draft || busy) return;
    setFeedback(null); setFeedbackAction('save'); setBusy(true); setBusyAction('save');
    try {
      const changes = editableRegistryDraft(kind, draft);
      if (kind === 'school') {
        if (databaseMode) await sendRegistryCommand({ action: 'updateSchool', id: selected.id, version: selected.version, input: changes });
        else updateCampus(selected.id, changes as Partial<Campus>);
        const oldPath = buildCampusPath(selected.slug);
        if (location.pathname === oldPath) navigate(buildCampusPath(normalizeSlug(String(changes.slug))));
      } else {
        if (databaseMode) await sendRegistryCommand({ action: 'updateClub', id: selected.id, version: selected.version, input: changes });
        else updateClub(selected.id, changes as Partial<Club>);
        const oldClub = selected as Club;
        if (location.pathname === buildClubPath(oldClub.campusSlug, oldClub.slug)) navigate(buildClubPath(String(changes.campusSlug), normalizeSlug(String(changes.slug))));
      }
      if (databaseMode) await refreshFromServer();
      setFeedback({ text: databaseMode ? 'Changes saved to the shared directory.' : 'Changes saved in this browser.', error: false });
    } catch (error) { setFeedback({ text: error instanceof Error ? error.message : 'Could not save changes.', error: true }); }
    finally { setBusy(false); setBusyAction(null); }
  };
  const remove = async () => {
    if (!selected || !canRemove || busy) return;
    const removed = selected;
    setFeedback(null); setFeedbackAction('other'); setBusy(true); setBusyAction('archive');
    try {
      if (databaseMode) {
        await sendRegistryCommand({ action: kind === 'school' ? 'archiveSchool' : 'archiveClub', id: removed.id, version: removed.version });
        setRecentArchive({ id: removed.id, name: removed.name, kind, version: (removed.version ?? 0) + 1 });
        await refreshFromServer();
      } else if (kind === 'school') deleteCampus(removed.id);
      else deleteClub(removed.id);
      setPendingRemoval(false);
      setSelectedId('');
      setFeedback({ text: `${removed.name} ${databaseMode ? 'archived. It can be restored as a draft.' : 'deleted from this browser.'}`, error: false });
    } catch (error) { setPendingRemoval(false); setFeedback({ text: error instanceof Error ? error.message : 'Could not remove record.', error: true }); }
    finally { setBusy(false); setBusyAction(null); }
  };
  const publish = async () => {
    if (!selected || busy) return;
    setFeedback(null); setFeedbackAction('publish'); setBusy(true); setBusyAction('publish');
    try {
      await sendRegistryCommand({ action: kind === 'school' ? 'publishSchool' : 'publishClub', id: selected.id, version: selected.version });
      await refreshFromServer();
      setFeedback({ text: 'Publication queued for a public rebuild.', error: false });
    } catch (error) { setFeedback({ text: error instanceof Error ? error.message : 'Could not publish.', error: true }); }
    finally { setBusy(false); setBusyAction(null); }
  };
  const restore = async (record: RecentArchive | RecordItem) => {
    if (busy) return;
    setFeedback(null); setFeedbackAction('other'); setBusy(true); setBusyAction('restore');
    try {
      const restoreKind = 'kind' in record ? record.kind : kind;
      await sendRegistryCommand({ action: restoreKind === 'school' ? 'restoreSchool' : 'restoreClub', id: record.id, version: record.version });
      setRecentArchive(null);
      setArchivedSchools((current) => current.filter((item) => item.id !== record.id));
      await refreshFromServer();
      setShowArchived(false); setSelectedId(record.id);
      setFeedback({ text: `${record.name} restored as a draft. Publish it separately when approved.`, error: false });
    } catch (error) { setFeedback({ text: error instanceof Error ? error.message : 'Could not restore.', error: true }); }
    finally { setBusy(false); setBusyAction(null); }
  };
  const resetLocalData = async () => {
    if (busy || !window.confirm('Reset all local school and club changes in this browser?')) return;
    setFeedback(null); setFeedbackAction('other'); setBusy(true); setBusyAction('reset');
    try { await resetAllRegistry(); setFeedback({ text: 'Local school and club changes were reset.', error: false }); }
    catch { setFeedback({ text: 'Could not reset local data.', error: true }); }
    finally { setBusy(false); setBusyAction(null); }
  };

  if (databaseMode && !registryComplete) return <p role="status" className="p-4 text-sm">Loading editor records…</p>;
  return <div className="space-y-4">
    <p className="text-sm text-[#475569] dark:text-slate-300">Find a club, edit its details, or archive it. Archived clubs keep their pages and can be restored as drafts.</p>
    <div className="grid grid-cols-2 gap-2" role="group" aria-label="Manage record type">
      <button type="button" aria-pressed={kind === 'club'} onClick={() => changeKind('club')} className={`rounded-lg border px-3 py-2 text-sm font-semibold ${kind === 'club' ? 'bg-[#0B2240] text-white' : 'dark:text-white'}`}>Clubs</button>
      <button type="button" aria-pressed={kind === 'school'} onClick={() => changeKind('school')} className={`rounded-lg border px-3 py-2 text-sm font-semibold ${kind === 'school' ? 'bg-[#0B2240] text-white' : 'dark:text-white'}`}>Schools</button>
    </div>
    <div className="flex items-center justify-between gap-3">
      <label className="min-w-0 flex-1 text-xs font-semibold text-[#1E293B] dark:text-slate-200">Search {kind === 'club' ? 'clubs' : 'schools'}
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={kind === 'club' ? 'Name, school, or category' : 'Name or slug'} className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm dark:bg-[#071120]" />
      </label>
      {databaseMode && (kind === 'club' || isAdmin) && <button type="button" aria-pressed={showArchived} onClick={() => { setShowArchived((value) => !value); setSelectedId(''); }} className="mt-5 shrink-0 rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs font-semibold text-[#0B2240] dark:text-white">{showArchived ? 'Active' : 'Archived'}</button>}
    </div>
    <ActionFeedback pending={busyAction === 'archive' ? 'Archiving record…' : busyAction === 'restore' ? 'Restoring record…' : busyAction === 'reset' ? 'Resetting local data…' : undefined} message={feedbackAction === 'other' ? feedback?.text : undefined} error={feedbackAction === 'other' && feedback?.error} />
    {recentArchive && databaseMode && <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
      <span>Recently archived: {recentArchive.name}</span>
      <button type="button" disabled={busy} onClick={() => void restore(recentArchive)} className="font-bold underline disabled:opacity-50">Restore now</button>
    </div>}
    {(showArchived && kind === 'club' && archivedClubs.error || archivedSchoolError && showArchived && kind === 'school') && <p role="alert" className="text-sm text-[#8B1E24]">{kind === 'club' ? archivedClubs.error : archivedSchoolError}</p>}
    <div className="max-h-52 space-y-1 overflow-y-auto rounded-xl border border-[#CBD5E1] p-1.5 dark:border-[#1E3A5F]" aria-label={`${showArchived ? 'Archived' : 'Active'} ${kind}s`}>
      {visibleItems.map((item) => <button key={item.id} type="button" aria-current={selected?.id === item.id ? 'true' : undefined} onClick={() => chooseRecord(item.id)} className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm ${selected?.id === item.id ? 'bg-[#EAF1F8] font-semibold text-[#0B2240] dark:bg-[#17324E] dark:text-white' : 'text-[#475569] hover:bg-[#F1F5F9] dark:text-slate-300 dark:hover:bg-[#102339]'}`}>
        <span className="min-w-0 truncate">{item.name}{kind === 'club' && <span className="ml-2 text-xs font-normal text-[#64748B]">{campusNames.get((item as Club).campusSlug) ?? (item as Club).campusSlug}</span>}</span>
        {databaseMode && <span className="shrink-0 text-[11px] capitalize text-[#64748B]">{item.status}</span>}
      </button>)}
      {!visibleItems.length && <p className="p-3 text-sm text-[#64748B]">{showArchived && archivedClubs.loading ? 'Loading archived clubs…' : query ? 'No matching records.' : `No ${showArchived ? 'archived' : 'active'} ${kind}s.`}</p>}
    </div>
    {showArchived && kind === 'club' && archivedClubs.nextCursor && <button type="button" disabled={archivedClubs.loading} onClick={() => void archivedClubs.loadMore()} className="w-full rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50">{archivedClubs.loading ? 'Loading…' : 'Show more archived clubs'}</button>}
    {!(showArchived && kind === 'club') && matches.length > visibleCount && <button type="button" onClick={() => setVisibleCount((count) => count + 40)} className="w-full rounded-lg border px-3 py-2 text-sm font-semibold">Show more {kind}s</button>}
    {selected && <section className="space-y-4 border-t border-[#E2E8F0] pt-4 dark:border-[#1E3A5F]" aria-label={`Details for ${selected.name}`}>
      <h3 className="font-display text-lg font-bold text-[#0B2240] dark:text-white">{selected.name}</h3>
      {showArchived ? <button type="button" disabled={busy} onClick={() => void restore(selected)} className="rounded-lg bg-[#0B2240] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busyAction === 'restore' ? 'Restoring…' : `Restore ${kind} as draft`}</button> : <>
        <div className="rounded-xl border border-[#F1C5C5] bg-[#FFF8F8] p-4 dark:border-[#713E42] dark:bg-[#281A22]">
          <h4 className="text-sm font-bold text-[#8B1E24] dark:text-[#FCA5A5]">Remove this {kind}</h4>
          <p className="mt-1 text-xs leading-5 text-[#475569] dark:text-slate-300">{databaseMode ? 'Archive removes it from the directory while preserving its record and page layout.' : 'Delete removes this browser’s record and local page layout.'}</p>
          {canRemove ? <button type="button" disabled={busy} onClick={() => setPendingRemoval(true)} className="mt-3 rounded-lg border border-[#8B1E24] px-3 py-2 text-sm font-semibold text-[#8B1E24] disabled:opacity-50 dark:text-[#FCA5A5]">{databaseMode ? 'Archive' : 'Delete'} {kind}…</button>
            : <p className="mt-3 text-xs font-semibold text-[#8B1E24] dark:text-[#FCA5A5]">An administrator must archive {kind === 'club' ? 'a published club' : 'a school'}.</p>}
        </div>
        <form onSubmit={save} aria-busy={busyAction === 'save'} className="space-y-4">
          <RegistryFields kind={kind} draft={draft ?? {}} campuses={campuses} onChange={(key, value) => setDraft((current) => ({ ...current, [key]: value }))} />
          <div className="flex flex-wrap gap-2 pt-2">
            <button type="submit" disabled={busy} className="rounded-lg bg-[#0B2240] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busyAction === 'save' ? 'Saving changes…' : 'Save changes'}</button>
            {databaseMode && isAdmin && selected.status === 'draft' && <button type="button" disabled={busy} onClick={() => void publish()} className="rounded-lg border border-[#0B2240] px-4 py-2 text-sm font-semibold text-[#0B2240] disabled:opacity-50 dark:text-white">{busyAction === 'publish' ? 'Publishing…' : `Publish ${kind}`}</button>}
          </div>
          <ActionFeedback pending={busyAction === 'save' ? 'Saving changes to the directory…' : busyAction === 'publish' ? 'Publishing this page…' : undefined} message={feedbackAction === 'save' || feedbackAction === 'publish' ? feedback?.text : undefined} error={(feedbackAction === 'save' || feedbackAction === 'publish') && feedback?.error} />
        </form>
      </>}
    </section>}
    {!databaseMode && <details className="border-t border-[#E2E8F0] pt-4 dark:border-[#1E3A5F]">
      <summary className="cursor-pointer text-sm font-semibold text-[#475569] dark:text-slate-300">Advanced local data</summary>
      <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">Resetting removes school and club changes saved in this browser.</p>
      <button type="button" disabled={busy} onClick={() => void resetLocalData()} className="mt-3 rounded-lg border border-[#8B1E24] px-3 py-2 text-xs font-semibold text-[#8B1E24] disabled:opacity-50 dark:text-[#FCA5A5]">{busyAction === 'reset' ? 'Resetting…' : 'Reset local data'}</button>
    </details>}
    {pendingRemoval && selected && <RegistryRemovalDialog name={selected.name} kind={kind} shared={databaseMode} dependentClubs={dependentClubs} busy={busy} onCancel={() => setPendingRemoval(false)} onConfirm={() => void remove()} />}
  </div>;
}
