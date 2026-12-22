import React, { useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  CopyPlus,
  Download,
  Plus,
  Upload,
  X,
} from 'lucide-react';
import {
  type Club,
} from '../data/registry';
import { useRegistry } from '../context/RegistryContext';
import { campusHostname, clubHostname, normalizeSlug } from '../data/registryModel';
import { emptyCampusDraft, emptyClubDraft, type CampusDraft, type ClubDraft } from '../data/registryDrafts';
import { RegistryFields } from './RegistryFields';
import { ManageRegistryPanel } from './ManageRegistryPanel';
import { ActionFeedback } from './ActionFeedback';
import { fetchRegistry, sendRegistryCommand } from '../data/registryApi';
import { migrateBrowserLayouts } from '../data/migrateBrowserLayouts';

interface AddEntityDrawerProps {
  open: boolean;
  onClose: () => void;
  defaultCampusSlug?: string;
  initialTab?: 'club' | 'campus' | 'associate' | 'manage';
  onCreatedClub?: (campusSlug: string, clubSlug: string, club: Club) => void;
  onCreatedCampus?: (campusSlug: string) => void;
}

export function AddEntityDrawer({
  open,
  onClose,
  defaultCampusSlug,
  initialTab = 'club',
  onCreatedClub,
  onCreatedCampus,
}: AddEntityDrawerProps) {
  const {
    campuses,
    clubs,
    availableCategories,
    addCampus,
    addClub,
    associateClubWithCampus,
    exportRegistrySnapshot,
    importRegistrySnapshot,
    databaseMode,
    registryComplete,
    refreshFromServer,
  } = useRegistry();

  const [mode, setMode] = useState<'club' | 'campus' | 'associate' | 'manage'>(initialTab);

  const [campusDraft, setCampusDraft] = useState<CampusDraft>(emptyCampusDraft);
  const [clubDraft, setClubDraft] = useState<ClubDraft>(() => emptyClubDraft(defaultCampusSlug || campuses[0]?.slug || ''));

  // Associate / Import state
  const [sourceClubId, setSourceClubId] = useState(clubs[0]?.id || '');
  const [targetCampusSlug, setTargetCampusSlug] = useState(
    campuses[1]?.slug || campuses[0]?.slug || ''
  );
  const [associateMode, setAssociateMode] = useState<'clone' | 'move'>('clone');
  const [importJson, setImportJson] = useState('');

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [busyAction, setBusyAction] = useState<'club' | 'campus' | 'associate' | 'import' | 'migrate' | null>(null);
  const [manageBusy, setManageBusy] = useState(false);
  const drawerBusy = Boolean(busyAction) || manageBusy;

  useEffect(() => {
    if (open) {
      setMode(initialTab);
      setClubDraft((current) => ({ ...current, campusSlug: defaultCampusSlug || campuses[0]?.slug || '' }));
      if (clubs.length > 0 && !clubs.some((c) => c.id === sourceClubId)) {
        setSourceClubId(clubs[0].id);
      }
      setError('');
      setSuccessMsg('');
    }
  }, [open, initialTab, defaultCampusSlug]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !drawerBusy) {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose, drawerBusy]);

  useEffect(() => { if (open && databaseMode && !registryComplete) void refreshFromServer().catch(() => {}); }, [open,databaseMode,registryComplete,refreshFromServer]);

  if (!open) return null;
  if (databaseMode && !registryComplete) return <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-[#0B2240]/55 text-white">Loading editor records…</div>;

  const handleSubmitCampus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyAction) return;
    setError(''); setSuccessMsg(''); setBusyAction('campus');
    try {
      const created = databaseMode
        ? await sendRegistryCommand<{ slug: string }>({ action:'createSchool', input:campusDraft })
        : addCampus(campusDraft);
      if (databaseMode) await refreshFromServer();
      setCampusDraft(emptyCampusDraft());
      onCreatedCampus?.(created.slug);
      onClose();
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not add school.'); }
    finally { setBusyAction(null); }
  };

  const handleSubmitClub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyAction) return;
    setError(''); setSuccessMsg(''); setBusyAction('club');
    try {
      const created = databaseMode
        ? await sendRegistryCommand<Club>({ action:'createClub', input:clubDraft })
        : addClub(clubDraft);
      if (databaseMode) await refreshFromServer();
      setClubDraft(emptyClubDraft(created.campusSlug));
      onCreatedClub?.(created.campusSlug, created.slug, created);
      onClose();
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not add club.'); }
    finally { setBusyAction(null); }
  };

  const handleAssociateClub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyAction) return;
    setError('');
    setSuccessMsg('');

    if (!sourceClubId || !targetCampusSlug) {
      setError('Select both a club and a target campus.');
      return;
    }

    setBusyAction('associate');
    let result: Club | null;
    try {
      result = databaseMode
        ? await sendRegistryCommand<Club>({ action:associateMode === 'clone' ? 'cloneClub' : 'moveClub', id:sourceClubId, targetCampusSlug, version:(clubs.find((item) => item.id === sourceClubId) as Club & {version?:number})?.version })
        : associateClubWithCampus(sourceClubId, targetCampusSlug, associateMode);
      if (databaseMode) await refreshFromServer();
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not move or clone club.'); return; }
    finally { setBusyAction(null); }
    if (!result) {
      setError(
        'Cannot associate: a club with the same subdomain slug already exists at that campus.'
      );
      return;
    }

    setSuccessMsg(
      `${associateMode === 'clone' ? 'Cloned' : 'Moved'} "${result.name}" to ${result.subdomain}.`
    );
  };

  const handleDownloadSnapshot = () => {
    const snapshot = exportRegistrySnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pcss-clubs-registry.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSnapshot = async () => {
    if (busyAction) return;
    setError('');
    setSuccessMsg('');
    if (!importJson.trim()) {
      setError('Paste a valid registry JSON payload first.');
      return;
    }
    setBusyAction('import');
    if (databaseMode) {
      try {
        const dryRun = await sendRegistryCommand<{schools:number;clubs:number;conflicts:string[];revision:number}>({action:'import',snapshot:importJson,dryRun:true});
        if (dryRun.conflicts.length) { setError(dryRun.conflicts.slice(0,3).join(' ')); return; }
        if (!window.confirm(`Import ${dryRun.schools} schools and ${dryRun.clubs} clubs as drafts into the shared directory?`)) return;
        const current = await fetchRegistry();
        await sendRegistryCommand({action:'import',snapshot:importJson,dryRun:false,expectedRevision:current.revision});
        await refreshFromServer();
        setImportJson('');
        setSuccessMsg(`Imported ${dryRun.clubs} draft clubs into the shared directory.`);
      } catch (error) { setError(error instanceof Error ? error.message : 'Import failed.'); }
      finally { setBusyAction(null); }
      return;
    }
    try {
      const res = importRegistrySnapshot(importJson);
      if (!res.ok) { setError(res.error || 'Import failed.'); return; }
      setImportJson('');
      setSuccessMsg(`Imported registry cleanly (${res.count} clubs active).`);
    } catch (error) { setError(error instanceof Error ? error.message : 'Import failed.'); }
    finally { setBusyAction(null); }
  };
  const handleMigrateLayouts = async () => {
    if (busyAction) return;
    if (!window.confirm('Copy valid layouts from this browser to empty shared draft pages? Existing shared layouts will be skipped.')) return;
    setBusyAction('migrate'); setError(''); setSuccessMsg('');
    try {
      const result=await migrateBrowserLayouts(campuses,clubs);
      setSuccessMsg(`Copied ${result.imported} draft layouts; skipped ${result.skipped}.`);
      setError('');
    } catch (error) { setError(error instanceof Error?error.message:'Could not copy browser layouts.'); }
    finally { setBusyAction(null); }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B2240]/55 dark:bg-[#050D1A]/75 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Registry and school administration"
      onPointerDown={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget && !drawerBusy) onClose();
      }}
      onMouseDown={(event) => event.stopPropagation()}
      onDragStart={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <div
        className="site-card flex h-[100dvh] w-full max-w-lg flex-col border-l border-[#E2E8F0] bg-white shadow-2xl dark:border-[#1E3A5F] dark:bg-[#0E1C33]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="gap-2 px-4 sm:px-6 py-5 border-b border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center justify-between">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[#0B2240] dark:text-white">
              Manage clubs and schools
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              {databaseMode ? 'Add and manage schools and clubs in the shared directory' : 'Add and manage schools and clubs in this browser'}
            </p>
          </div>
          <button
            type="button"
            disabled={drawerBusy}
            onClick={onClose}
            aria-label="Close drawer"
            className="shrink-0 p-2 rounded-lg text-[#64748B] dark:text-slate-400 hover:text-[#1E293B] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-[#F1F5F9] dark:bg-[#071120] border border-transparent dark:border-[#1E3A5F] rounded-lg">
            <button
              type="button"
              disabled={drawerBusy}
              onClick={() => {
                setMode('club');
                setError('');
                setSuccessMsg('');
              }}
              className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'club'
                  ? 'bg-white dark:bg-[#0E1C33] text-[#0B2240] dark:text-white shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#1E293B] dark:hover:text-white'
              }`}
            >
              Add Club
            </button>
            <button
              type="button"
              disabled={drawerBusy}
              onClick={() => { setMode('manage'); setError(''); setSuccessMsg(''); }}
              className={`py-2 px-1 rounded-md text-xs font-semibold transition-colors ${mode === 'manage' ? 'bg-white dark:bg-[#0E1C33] text-[#0B2240] dark:text-white shadow-xs' : 'text-[#64748B] dark:text-slate-400 hover:text-[#1E293B] dark:hover:text-white'}`}
            >
              Manage clubs
            </button>
            <button
              type="button"
              disabled={drawerBusy}
              onClick={() => {
                setMode('campus');
                setError('');
                setSuccessMsg('');
              }}
              className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'campus'
                  ? 'bg-white dark:bg-[#0E1C33] text-[#0B2240] dark:text-white shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#1E293B] dark:hover:text-white'
              }`}
            >
              Add School
            </button>
            <button
              type="button"
              disabled={drawerBusy}
              onClick={() => {
                setMode('associate');
                setError('');
                setSuccessMsg('');
              }}
              className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'associate'
                  ? 'bg-white dark:bg-[#0E1C33] text-[#0B2240] dark:text-white shadow-xs'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#1E293B] dark:hover:text-white'
              }`}
            >
              More tools
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {mode === 'club' && (
            <form id="add-club-form" onSubmit={handleSubmitClub} className="space-y-4">
              <p className="text-xs text-[#64748B] dark:text-slate-400">Enter verified details. Unknown contact or meeting fields can stay blank.</p>
              <RegistryFields kind="club" draft={clubDraft as unknown as Record<string, unknown>} campuses={campuses} onChange={(key, value) => setClubDraft((current) => ({ ...current, [key]: value }))} />
              <p className="text-xs text-[#64748B] dark:text-slate-400">URL: {clubHostname(clubDraft.campusSlug, normalizeSlug(clubDraft.slug || clubDraft.name) || 'club')}</p>
            </form>
          )}

          {mode === 'campus' && (
            <form id="add-campus-form" onSubmit={handleSubmitCampus} className="space-y-4">
              <p className="text-xs text-[#64748B] dark:text-slate-400">Add a school once; navigation, routes, and Puck page templates use the registry record.</p>
              <RegistryFields kind="school" draft={campusDraft as unknown as Record<string, unknown>} campuses={campuses} onChange={(key, value) => setCampusDraft((current) => ({ ...current, [key]: value }))} />
              <p className="text-xs text-[#64748B] dark:text-slate-400">URL: {campusHostname(normalizeSlug(campusDraft.slug || campusDraft.name) || 'school')}</p>
            </form>
          )}

          {mode === 'associate' && (
            <div className="space-y-6">
              <form
                onSubmit={handleAssociateClub}
                className="p-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F8FAFC] dark:bg-[#071120] space-y-4"
              >
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0B2240] dark:text-white">
                    Copy or move a club
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                    Clone a club chapter to expand it to another campus, or move an existing
                    organization between schools.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] dark:text-slate-200 mb-1.5">
                    Select Club
                  </label>
                  <select
                    value={sourceClubId}
                    onChange={(e) => setSourceClubId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0E1C33] text-[#1E293B] dark:text-slate-100 border border-[#CBD5E1] dark:border-[#1E3A5F] rounded-lg focus:outline-none focus:border-[#0B2240] dark:focus:border-[#D4AF37]"
                  >
                    {clubs.map((club) => (
                      <option key={club.id} value={club.id}>
                        {club.name} ({club.campusSlug})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] dark:text-slate-200 mb-1.5">
                    Target School / Campus
                  </label>
                  <select
                    value={targetCampusSlug}
                    onChange={(e) => setTargetCampusSlug(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0E1C33] text-[#1E293B] dark:text-slate-100 border border-[#CBD5E1] dark:border-[#1E3A5F] rounded-lg focus:outline-none focus:border-[#0B2240] dark:focus:border-[#D4AF37]"
                  >
                    {campuses.map((campus) => (
                      <option key={campus.id} value={campus.slug}>
                        {campus.name} ({campus.subdomain})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAssociateMode('clone')}
                    className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      associateMode === 'clone'
                        ? 'bg-[#0B2240] dark:bg-[#1E3A5F] text-white border-[#0B2240] dark:border-[#93C5FD]/40'
                        : 'bg-white dark:bg-[#0E1C33] text-[#475569] dark:text-slate-300 border-[#CBD5E1] dark:border-[#1E3A5F]'
                    }`}
                  >
                    <CopyPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Clone Chapter</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssociateMode('move')}
                    className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      associateMode === 'move'
                        ? 'bg-[#8B1E24] text-white border-[#8B1E24]'
                        : 'bg-white dark:bg-[#0E1C33] text-[#475569] dark:text-slate-300 border-[#CBD5E1] dark:border-[#1E3A5F]'
                    }`}
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reassign Campus</span>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={Boolean(busyAction)}
                  className="w-full py-2 px-4 rounded-lg text-xs font-semibold bg-[#0B2240] dark:bg-[#1E3A5F] text-white hover:bg-[#102A43] dark:hover:bg-[#284B78] transition-colors"
                >
                  {busyAction === 'associate' ? 'Applying association…' : 'Apply School Association'}
                </button>
              </form>

              <div className="p-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#071120] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#0B2240] dark:text-white">
                      {databaseMode?'Transfer registry data':'Back up local data'}
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      Export or import an entire schools &amp; clubs snapshot.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={handleDownloadSnapshot}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#CBD5E1] dark:border-[#1E3A5F] text-[#1E293B] dark:text-slate-100 hover:border-[#0B2240] dark:hover:border-slate-400 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Export JSON</span>
                  </button>
                </div>

                <textarea
                  rows={4}
                  value={importJson}
                  onChange={(e) => setImportJson(e.target.value)}
                  placeholder='Paste {"campuses": [...], "clubs": [...]} JSON...'
                  className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-[#0E1C33] text-[#1E293B] dark:text-slate-100 placeholder:text-[#64748B] dark:placeholder:text-slate-500 border border-[#CBD5E1] dark:border-[#1E3A5F] rounded-lg focus:outline-none focus:border-[#0B2240] dark:focus:border-[#D4AF37]"
                />
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={handleImportSnapshot}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#8B1E24] text-white hover:bg-[#A61C24] transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{busyAction === 'import' ? 'Importing…' : 'Import Registry JSON'}</span>
                </button>
                {databaseMode && <button type="button" disabled={Boolean(busyAction)} onClick={() => void handleMigrateLayouts()} className="ml-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#0B2240] text-[#0B2240] dark:text-white">{busyAction === 'migrate' ? 'Copying layouts…' : 'Copy browser layouts as drafts'}</button>}
              </div>
            </div>
          )}
          {mode === 'manage' && <ManageRegistryPanel onBusyChange={setManageBusy} />}
        </div>

        <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4 dark:border-[#1E3A5F] dark:bg-[#071120]">
          <ActionFeedback className="mb-2" pending={busyAction ? ({ club: 'Adding club…', campus: 'Adding school…', associate: 'Updating club association…', import: 'Importing registry data…', migrate: 'Copying layouts…' })[busyAction] : undefined} message={!busyAction ? error || successMsg : undefined} error={Boolean(error)} />
          <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={drawerBusy}
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-[#475569] dark:text-slate-300 hover:text-[#1E293B] dark:hover:text-white transition-colors"
          >
            {mode === 'associate' || mode === 'manage' ? 'Done' : 'Cancel'}
          </button>
          {mode !== 'associate' && mode !== 'manage' && (
            <button
              type="submit"
              disabled={Boolean(busyAction)}
              form={mode === 'club' ? 'add-club-form' : 'add-campus-form'}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#8B1E24] text-white hover:bg-[#A61C24] transition-colors"
            >
              {mode === 'club' ? <Plus className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
              <span>{busyAction === 'club' ? 'Adding club…' : busyAction === 'campus' ? 'Adding school…' : mode === 'club' ? 'Add Club' : 'Add School'}</span>
            </button>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
