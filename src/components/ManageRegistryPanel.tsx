import React, { useEffect, useState } from 'react';
import { useRegistry } from '../context/RegistryContext';
import { type Campus, type Club } from '../data/registry';
import { useLocation, useNavigate } from 'react-router-dom';
import { buildCampusPath, buildClubPath } from '../middleware/tenantRouting';
import { normalizeSlug } from '../data/registryModel';
import { RegistryFields } from './RegistryFields';
import { sendRegistryCommand } from '../data/registryApi';
import { useRegistryAdmin } from '../hooks/useRegistryAdmin';

export function ManageRegistryPanel() {
  const { campuses, clubs, updateCampus, deleteCampus, updateClub, deleteClub, resetAllRegistry, databaseMode, registryComplete, refreshFromServer } = useRegistry();
  useEffect(() => { if (databaseMode && !registryComplete) void refreshFromServer().catch(() => {}); }, [databaseMode,registryComplete,refreshFromServer]);
  const location = useLocation();
  const navigate = useNavigate();
  const [kind, setKind] = useState<'school' | 'club'>('school');
  const [selectedId, setSelectedId] = useState('');
  const [draft, setDraft] = useState<Record<string, unknown> | null>(null);
  const [message, setMessage] = useState('');
  const isAdmin = useRegistryAdmin(databaseMode);
  const [showArchived, setShowArchived] = useState(false);
  const [archivedItems, setArchivedItems] = useState<Array<Campus | Club>>([]);
  useEffect(() => {
    if (!databaseMode || !isAdmin || !showArchived) return;
    void fetch(`/api/registry?view=${kind==='school'?'schools':'clubs'}&status=archived&limit=100`,{credentials:'same-origin'}).then((response)=>response.json()).then((result)=>setArchivedItems(Array.isArray(result.items)?result.items:[])).catch(()=>setArchivedItems([]));
  },[databaseMode,isAdmin,showArchived,kind]);
  const items = showArchived ? archivedItems : kind === 'school' ? campuses : clubs;
  const selected = items.find((item) => item.id === selectedId) ?? items[0];

  useEffect(() => {
    setSelectedId(selected?.id ?? '');
    setDraft(selected ? { ...selected } : null);
    setMessage('');
  }, [kind, selected?.id]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || !draft) return;
    try {
      const { id: _id, subdomain: _subdomain, version: _version, status: _status, ...changes } = draft;
      if (kind === 'school') {
        if (databaseMode) await sendRegistryCommand({action:'updateSchool',id:selected.id,version:(selected as Campus & {version?:number}).version,input:changes});
        else updateCampus(selected.id, changes as Partial<Campus>);
        const oldPath = buildCampusPath((selected as Campus).slug);
        if (location.pathname === oldPath) navigate(buildCampusPath(normalizeSlug(String(changes.slug))));
      } else {
        if (databaseMode) await sendRegistryCommand({action:'updateClub',id:selected.id,version:(selected as Club & {version?:number}).version,input:changes});
        else updateClub(selected.id, changes as Partial<Club>);
        const oldClub = selected as Club;
        if (location.pathname === buildClubPath(oldClub.campusSlug, oldClub.slug)) navigate(buildClubPath(String(changes.campusSlug), normalizeSlug(String(changes.slug))));
      }
      if (databaseMode) await refreshFromServer();
      setMessage(databaseMode ? 'Changes saved to the shared directory.' : 'Changes saved in this browser.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save changes.');
    }
  };

  const remove = async () => {
    if (!selected) return;
    const affected = kind === 'school' ? clubs.filter((club) => club.campusSlug === (selected as Campus).slug).length : 0;
    if (!window.confirm(databaseMode ? `Archive ${selected.name}?` : `Delete ${selected.name}${affected ? ` and its ${affected} clubs` : ''} from this browser?`)) return;
    try {
      if (databaseMode) {
        await sendRegistryCommand({action:kind === 'school' ? 'archiveSchool' : 'archiveClub',id:selected.id,version:(selected as Campus & {version?:number}).version});
        await refreshFromServer();
      } else if (kind === 'school') deleteCampus(selected.id);
      else deleteClub(selected.id);
      setMessage(databaseMode ? 'Record archived.' : 'Record deleted from this browser.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not delete record.');
    }
  };
  const publish = async () => {
    if (!selected) return;
    try {
      await sendRegistryCommand({action:kind==='school'?'publishSchool':'publishClub',id:selected.id,version:(selected as Campus & {version?:number}).version});
      await refreshFromServer(); setMessage('Publication queued for a public rebuild.');
    } catch (error) { setMessage(error instanceof Error?error.message:'Could not publish.'); }
  };
  const restore = async () => {
    if (!selected) return;
    try {
      await sendRegistryCommand({action:kind==='school'?'restoreSchool':'restoreClub',id:selected.id,version:(selected as Campus & {version?:number}).version});
      setArchivedItems((current)=>current.filter((item)=>item.id!==selected.id));
      await refreshFromServer(); setMessage('Record restored as a draft.');
    } catch (error) { setMessage(error instanceof Error?error.message:'Could not restore.'); }
  };

  if (databaseMode && !registryComplete) return <p role="status" className="p-4 text-sm">Loading editor records…</p>;
  return (
    <div className="space-y-4">
      <p className="text-xs text-[#64748B] dark:text-slate-400">{databaseMode ? 'Changes are saved to the shared directory. Draft records are not public.' : 'Changes here affect this browser. Public updates require a reviewed deployment.'}</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setKind('school')} className={`rounded-lg border px-3 py-2 text-sm font-semibold ${kind === 'school' ? 'bg-[#0B2240] text-white' : 'dark:text-white'}`}>Schools</button>
        <button type="button" onClick={() => setKind('club')} className={`rounded-lg border px-3 py-2 text-sm font-semibold ${kind === 'club' ? 'bg-[#0B2240] text-white' : 'dark:text-white'}`}>Clubs</button>
      </div>
      {databaseMode && isAdmin && <button type="button" onClick={()=>setShowArchived((value)=>!value)} className="text-sm font-semibold text-[#0B2240] underline dark:text-white">{showArchived?'Show active records':'Show archived records'}</button>}
      {selected ? <>
        <label className="block text-xs font-semibold text-[#1E293B] dark:text-slate-200">Choose {kind}
          <select className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] dark:border-[#1E3A5F] bg-white dark:bg-[#071120] px-3 py-2 text-sm dark:text-white" value={selected.id} onChange={(event) => setSelectedId(event.target.value)}>
            {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        {message && <p role="status" className="rounded-lg bg-[#F1F5F9] dark:bg-[#071120] p-3 text-sm text-[#0B2240] dark:text-white">{message}</p>}
        {!showArchived && <form onSubmit={save} className="space-y-4">
          <RegistryFields kind={kind} draft={draft ?? {}} campuses={campuses} onChange={(key, value) => setDraft((current) => ({ ...current, [key]: value }))} />
          <div className="flex flex-wrap gap-2 pt-2">
            <button type="submit" className="rounded-lg bg-[#0B2240] px-4 py-2 text-sm font-semibold text-white">Save changes</button>
            {databaseMode && isAdmin && (selected as Campus & {status?:string}).status==='draft' && <button type="button" onClick={() => void publish()} className="rounded-lg border border-[#0B2240] px-4 py-2 text-sm font-semibold text-[#0B2240] dark:text-white">Publish {kind}</button>}
            {(!databaseMode || isAdmin) && <button type="button" onClick={() => void remove()} className="rounded-lg border border-[#8B1E24] px-4 py-2 text-sm font-semibold text-[#8B1E24] dark:text-[#FCA5A5]">{databaseMode?'Archive':'Delete'} {kind}</button>}
          </div>
        </form>}
        {showArchived && <button type="button" onClick={() => void restore()} className="rounded-lg bg-[#0B2240] px-4 py-2 text-sm font-semibold text-white">Restore as draft</button>}
      </> : <p className="text-sm text-[#64748B]">No {kind}s yet. Use the Add tab to create one.</p>}
      {!databaseMode && <details className="border-t border-[#E2E8F0] pt-4 dark:border-[#1E3A5F]">
        <summary className="cursor-pointer text-sm font-semibold text-[#475569] dark:text-slate-300">Advanced local data</summary>
        <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">Resetting removes school and club changes saved in this browser.</p>
        <button type="button" onClick={() => { if (window.confirm('Reset all local school and club changes in this browser?')) void resetAllRegistry().then(() => setMessage('Local school and club changes were reset.')).catch(() => setMessage('Could not reset local data.')); }} className="mt-3 rounded-lg border border-[#8B1E24] px-3 py-2 text-xs font-semibold text-[#8B1E24] dark:text-[#FCA5A5]">Reset local data</button>
      </details>}
    </div>
  );
}
