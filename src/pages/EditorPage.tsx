import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Puck, type Data } from '@measured/puck';
import '@measured/puck/puck.css';
import {
  ArrowLeft,
  Download,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { useRegistry } from '../context/RegistryContext';
import { puckConfig } from '../puck/puck.config';
import { PageScope } from '../puck/PageScope';
import { isValidPageData, normalizePageData, pageExists, pageKey, pageLabel, pagePath, parseEditorPath } from '../puck/pageModel';
import { usePageMetadata } from '../hooks/usePageMetadata';
import { useSharedLayout } from '../hooks/useSharedLayout';
import { DATABASE_REGISTRY } from '../data/registryApi';
import { useRegistryAdmin } from '../hooks/useRegistryAdmin';
import { ActionFeedback } from '../components/ActionFeedback';
import { EditorSaveAction } from '../components/EditorSaveAction';

export function EditorPage() {
  const location = useLocation();
  const { campuses, clubs, registryComplete, refreshFromServer, getPageLayout, savePageLayout, resetPageLayout } = useRegistry();
  useEffect(() => { if (DATABASE_REGISTRY && !registryComplete) void refreshFromServer().catch(() => {}); }, [registryComplete,refreshFromServer]);
  const page = useMemo(() => parseEditorPath(location.pathname, campuses), [location.pathname, campuses]);
  const validPage = page && pageExists(page, campuses, clubs) ? page : null;
  const key = validPage ? pageKey(validPage) : 'unavailable';
  const initialData = useMemo(() => validPage ? getPageLayout(validPage) : null, [validPage, getPageLayout]);
  const shared = useSharedLayout(validPage,initialData);

  usePageMetadata({
    title: validPage ? `Edit ${pageLabel(validPage, campuses, clubs)} | Pioneer Clubs` : 'Page Editor | Pioneer Clubs',
    description: 'Visual editor for Pioneer Clubs pages.',
    canonicalPath: validPage ? pagePath(validPage) : '/',
    indexable: false,
  });

  const [editorKey, setEditorKey] = useState(0);
  const [currentData, setCurrentData] = useState<Data | null>(initialData);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [pendingAction, setPendingAction] = useState<'save' | 'publish' | 'reset' | 'import' | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [publicationData, setPublicationData] = useState<Data | null>(null);
  const isAdmin=useRegistryAdmin(DATABASE_REGISTRY);
  const publicationEnabled = import.meta.env.VITE_REGISTRY_PUBLICATION_ENABLED === 'true';
  const canPublish = DATABASE_REGISTRY && isAdmin && publicationEnabled;
  const publishUnavailableReason = !publicationEnabled
    ? 'Publishing is disabled in this environment. A site administrator must enable it before a page can go live.'
    : !isAdmin ? 'Only site administrators can publish to the public site.' : undefined;
  const importInput = useRef<HTMLInputElement>(null);
  const cancelPublicationButton = useRef<HTMLButtonElement>(null);
  const confirmPublicationButton = useRef<HTMLButtonElement>(null);
  const editRevision = useRef(0);

  useEffect(() => {
    if (!publicationData) return;
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cancelPublicationButton.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setPublicationData(null); }
      if (event.key !== 'Tab') return;
      const first = cancelPublicationButton.current;
      const last = confirmPublicationButton.current;
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown); returnFocus?.focus(); };
  }, [publicationData]);

  useEffect(() => {
    setCurrentData(shared.data);
    setEditorKey((value) => value + 1);
    setStatusMessage(null);
    setStatusError(false);
    setHasUnsavedChanges(false);
    setPublicationData(null);
  }, [key, shared.readToken]);

  if (DATABASE_REGISTRY && !registryComplete) return <div role="status" className="p-8">Loading editor records…</div>;
  if (DATABASE_REGISTRY && shared.loading) return <div role="status" className="site-canvas min-h-screen bg-[#F8FAFC] p-8 text-[#0B2240] dark:bg-[#071120] dark:text-white">Loading page draft…</div>;
  if (DATABASE_REGISTRY && shared.error) return <div className="site-canvas min-h-screen bg-[#F8FAFC] p-8 dark:bg-[#071120]"><div role="alert" className="site-card mx-auto max-w-lg rounded-xl border border-red-200 bg-white p-6 text-[#8B1E24] dark:border-red-900 dark:bg-[#0E1C33] dark:text-red-200"><h1 className="font-display text-xl font-bold">Could not load the page draft</h1><p className="mt-2 text-sm">{shared.error}</p><button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-lg bg-[#0B2240] px-4 py-2 text-sm font-semibold text-white">Try again</button></div></div>;
  if (!validPage || !initialData) {
    return (
      <div className="site-canvas min-h-screen bg-[#F8FAFC] dark:bg-[#071120] flex items-center justify-center p-6 transition-colors">
        <div className="max-w-md bg-white dark:bg-[#0E1C33] border border-[#E2E8F0] dark:border-[#1E3A5F] rounded-xl p-8 text-center">
          <h1 className="font-display text-xl font-bold text-[#0B2240] dark:text-white">
            Page unavailable
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mt-2">
            Choose a page from the club directory to edit.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0B2240] dark:bg-[#8B1E24] text-white hover:bg-[#102A43] dark:hover:bg-[#A61C24] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Directory</span>
          </Link>
        </div>
      </div>
    );
  }

  const save = async (data: Data, silent = false): Promise<boolean> => {
    if (!isValidPageData(validPage, data)) {
      setStatusMessage('Restore the required page block before saving.'); setStatusError(true);
      return false;
    }
    if (!silent) { setPendingAction('save'); setStatusMessage(null); setStatusError(false); }
    try {
      if (DATABASE_REGISTRY) await shared.save(data);
      else if (!savePageLayout(validPage,data)) throw new Error('Could not save. Export your changes.');
      if (!silent) { setStatusMessage(DATABASE_REGISTRY ? canPublish ? 'Draft saved. Select Publish to site above the preview when you are ready to make it public.' : publicationEnabled ? 'Draft saved. Only a site administrator can publish it using Publish to site.' : 'Draft saved. Publishing is disabled in this environment, so the public page is unchanged.' : 'Changes saved in this browser.'); setStatusError(false); }
      return true;
    } catch (error) { setStatusMessage(error instanceof Error ? error.message : 'Could not save.'); setStatusError(true); return false; }
    finally { if (!silent) setPendingAction(null); }
  };

  const handlePublish = async (data: Data) => {
    if (pendingAction) return;
    const revisionAtStart = editRevision.current;
    if (await save(data)) {
      if (editRevision.current === revisionAtStart) setHasUnsavedChanges(false);
      else setStatusMessage(`${DATABASE_REGISTRY ? 'Draft' : 'Page'} saved, but you made more changes while saving. Save again to include them.`);
    }
  };
  const handlePublicPublish = async (data: Data) => {
    if (!canPublish || pendingAction) return;
    setPublicationData(null);
    const revisionAtStart = editRevision.current;
    setPendingAction('publish'); setStatusMessage(null); setStatusError(false);
    if (!(await save(data, true))) { setPendingAction(null); return; }
    if (editRevision.current !== revisionAtStart) {
      setStatusMessage('Draft saved, but newer edits were made during saving. Save them before publishing.');
      setPendingAction(null);
      return;
    }
    setHasUnsavedChanges(false);
    try { await shared.publish(); setStatusMessage(editRevision.current === revisionAtStart ? 'Published to the site. The public update may take a few minutes to appear.' : 'Published to the site, but newer edits remain unpublished. Save and publish again to include them.'); }
    catch (error) { setStatusMessage(error instanceof Error ? error.message : 'Could not publish public page.'); setStatusError(true); }
    finally { setPendingAction(null); }
  };

  const handleReset = async () => {
    if (pendingAction) return;
    if (!window.confirm('Restore this page to its default layout?')) return;
    setPendingAction('reset'); setStatusMessage(null); setStatusError(false);
    try {
      if (DATABASE_REGISTRY) await shared.reset();
      const fresh = DATABASE_REGISTRY ? initialData : resetPageLayout(validPage);
      setCurrentData(fresh);
      setEditorKey((k) => k + 1);
      setHasUnsavedChanges(false);
      setStatusMessage('Page restored to its default layout.');
    } catch (error) { setStatusMessage(error instanceof Error ? error.message : 'Could not reset page.'); setStatusError(true); }
    finally { setPendingAction(null); }
  };

  const handleExportJson = () => {
    const payload = currentData || initialData;
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${key.replace(/:/g, '-')}-puck.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (file: File | undefined) => {
    if (!file || pendingAction) return;
    setPendingAction('import'); setStatusMessage(null); setStatusError(false);
    try {
      const parsed = normalizePageData(validPage, JSON.parse(await file.text()) as Data);
      if (!isValidPageData(validPage, parsed)) {
        setStatusMessage('This file is not a valid layout for this page.'); setStatusError(true);
        return;
      }
      if (!(await save(parsed, true))) {
        setStatusMessage('Could not import this layout.');
        return;
      }
      setCurrentData(parsed);
      setEditorKey((value) => value + 1);
      setHasUnsavedChanges(false);
      setStatusMessage(DATABASE_REGISTRY ? 'Layout imported and saved to the shared directory.' : 'Layout imported and saved in this browser.');
    } catch {
      setStatusMessage('Could not read the selected JSON file.'); setStatusError(true);
    } finally {
      if (importInput.current) importInput.current.value = '';
      setPendingAction(null);
    }
  };

  return (
    <PageScope page={validPage} isEditing>
    <div className="site-canvas min-h-screen flex flex-col bg-white dark:bg-[#071120]">
      {/* Custom Pioneer Visual Builder Top Bar */}
      <header className="bg-[#0B2240] dark:bg-[#050D1A] text-white border-b border-white/10 px-4 sm:px-6 min-h-14 flex items-center justify-between gap-2 sm:gap-4 shrink-0">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <Link
            to={pagePath(validPage)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="sm:hidden">Back</span><span className="hidden sm:inline">Back to page</span>
          </Link>
          <span className="hidden text-white/20 sm:inline" aria-hidden="true">
            |
          </span>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-white truncate">
              {pageLabel(validPage, campuses, clubs)}
            </p>
            <p className="hidden truncate font-mono text-[11px] text-[#D4AF37] sm:block" role="status">
              {hasUnsavedChanges ? 'Unsaved changes' : DATABASE_REGISTRY ? 'Editing shared draft' : 'Editing browser copy'}
            </p>
          </div>
        </div>

        <details className="relative shrink-0">
          <summary className="cursor-pointer rounded-md bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15">More actions</summary>
          <div className="absolute right-0 top-full z-50 mt-2 w-52 rounded-lg border border-[#CBD5E1] bg-white p-2 text-[#0B2240] shadow-xl dark:border-[#1E3A5F] dark:bg-[#0E1C33] dark:text-white">
            <button type="button" disabled={Boolean(pendingAction)} onClick={handleReset} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-[#F8FAFC] disabled:opacity-50 dark:hover:bg-[#162947]"><RotateCcw className="h-4 w-4" aria-hidden="true" />Restore default layout</button>
            <button type="button" onClick={handleExportJson} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-[#F8FAFC] dark:hover:bg-[#162947]"><Download className="h-4 w-4" aria-hidden="true" />Export layout</button>
            <input ref={importInput} type="file" accept="application/json,.json" className="hidden" aria-label="Import layout JSON" onChange={(event) => void handleImportJson(event.target.files?.[0])} />
            <button type="button" disabled={Boolean(pendingAction)} onClick={() => importInput.current?.click()} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-[#F8FAFC] disabled:opacity-50 dark:hover:bg-[#162947]"><Upload className="h-4 w-4" aria-hidden="true" />Import layout</button>
          </div>
        </details>
      </header>
      {(pendingAction || shared.error || statusMessage) && <div className="fixed bottom-4 right-4 z-[80] flex w-[min(24rem,calc(100vw-2rem))] items-start gap-1 rounded-xl bg-white p-2 shadow-2xl ring-1 ring-[#CBD5E1] dark:bg-[#0E1C33] dark:ring-[#1E3A5F]">
        <ActionFeedback className="min-w-0 flex-1" pending={pendingAction ? ({ save: 'Saving page draft…', publish: 'Publishing public page…', reset: 'Restoring default layout…', import: 'Importing layout…' })[pendingAction] : undefined} message={shared.error || statusMessage || undefined} error={!pendingAction && Boolean(shared.error || statusError)} />
        {!pendingAction && <button type="button" onClick={() => { setStatusMessage(null); setStatusError(false); }} aria-label="Dismiss editor message" className="shrink-0 rounded-lg p-2 text-[#475569] hover:bg-[#F1F5F9] dark:text-slate-300 dark:hover:bg-[#17324E]"><X className="size-4" aria-hidden="true" /></button>}
      </div>}
      {DATABASE_REGISTRY && <div id="editor-publication-status" className="border-b border-[#D4AF37]/40 bg-[#FFF8E6] px-4 py-2 text-xs leading-5 text-[#0B2240] dark:bg-[#132A43] dark:text-slate-100 sm:px-6" role="status">
        <strong>{hasUnsavedChanges ? 'Unsaved changes' : 'Draft workspace'}</strong><span className="mx-2" aria-hidden="true">·</span>{publishUnavailableReason || 'Save a draft or select Publish to site above the preview to make it public.'}
      </div>}
      {validPage.kind === 'credits' && <p className="border-b border-[#D4AF37]/40 bg-[#FFF8E6] px-4 py-2 text-xs leading-5 text-[#0B2240] dark:bg-[#132A43] dark:text-slate-100 sm:px-6">To edit contributors, select <strong>Credits &amp; Contributors</strong> in the preview and open <strong>Contribution Areas</strong>.</p>}
      {publicationData && <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#071120]/70 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setPublicationData(null); }}>
        <div role="dialog" aria-modal="true" aria-labelledby="publish-dialog-title" className="w-full max-w-md rounded-xl bg-white p-6 text-[#0B2240] shadow-2xl dark:bg-[#0E1C33] dark:text-white">
          <h2 id="publish-dialog-title" className="font-display text-xl font-bold">Publish {pageLabel(validPage, campuses, clubs)}?</h2>
          <p className="mt-3 text-sm leading-6 text-[#475569] dark:text-slate-300">Your current edits will be saved and sent to the public site. The update may take a few minutes to appear.</p>
          <div className="mt-6 flex justify-end gap-3">
            <button ref={cancelPublicationButton} type="button" onClick={() => setPublicationData(null)} className="rounded-lg px-4 py-2 text-sm font-semibold hover:bg-[#F1F5F9] dark:hover:bg-[#17324E]">Cancel</button>
            <button ref={confirmPublicationButton} type="button" onClick={() => void handlePublicPublish(publicationData)} className="rounded-lg bg-[#0B2240] px-4 py-2 text-sm font-semibold text-white hover:bg-[#17324E] dark:bg-[#8B1E24]">Publish to site</button>
          </div>
        </div>
      </div>}

      {/* Puck Drag-and-Drop Visual Editor */}
      <div className="flex-1 min-h-0">
        <Puck
          key={`${key}-${editorKey}`}
          config={puckConfig}
          data={currentData || initialData}
          onChange={(updated) => {
            editRevision.current += 1;
            setHasUnsavedChanges(true);
            setCurrentData(updated);
            setStatusMessage(null);
            setStatusError(false);
            if (!DATABASE_REGISTRY) {
              const revisionAtStart = editRevision.current;
              void save(updated, true).then((saved) => {
                if (saved && editRevision.current === revisionAtStart) setHasUnsavedChanges(false);
              });
            }
          }}
          overrides={{ headerActions: () => <EditorSaveAction onSave={handlePublish} onPublish={canPublish ? setPublicationData : undefined} publishUnavailableReason={publishUnavailableReason} pending={Boolean(pendingAction)} databaseMode={DATABASE_REGISTRY} /> }}
        />
      </div>
    </div>
    </PageScope>
  );
}
