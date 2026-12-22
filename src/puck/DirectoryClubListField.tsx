import React, { Suspense, lazy, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useRegistry } from '../context/RegistryContext';
import { usePageScope } from './PageScope';
import { arrangeDirectoryClubs, type DirectoryClubList } from './directoryClubList';
import { DATABASE_REGISTRY } from '../data/registryApi';

const AddEntityDrawer = lazy(() => import('../components/AddEntityDrawer').then((module) => ({ default: module.AddEntityDrawer })));

interface Props {
  value: DirectoryClubList;
  onChange: (value: DirectoryClubList) => void;
  readOnly?: boolean;
}

export function DirectoryClubListField({ value, onChange, readOnly }: Props) {
  const { clubs } = useRegistry();
  const { page } = usePageScope();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(40);
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());
  useEffect(() => setVisibleCount(40), [deferredQuery]);
  const list = value && Array.isArray(value.order) && Array.isArray(value.hidden) ? value : { order: [], hidden: [] };
  const scope = useMemo(() => page.kind === 'campus'
    ? clubs.filter((club) => club.campusSlug.toLowerCase() === page.campusSlug.toLowerCase())
    : clubs, [clubs, page]);
  const ordered = useMemo(() => arrangeDirectoryClubs(scope, { ...list, hidden: [] }), [scope, list]);
  const visible = useMemo(() => deferredQuery
    ? ordered.filter((club) => `${club.name} ${club.category} ${club.campusSlug}`.toLowerCase().includes(deferredQuery))
    : ordered, [ordered, deferredQuery]);

  const move = (id: string, direction: -1 | 1) => {
    const ids = ordered.map((club) => club.id);
    const index = ids.indexOf(id);
    const next = index + direction;
    if (next < 0 || next >= ids.length) return;
    [ids[index], ids[next]] = [ids[next], ids[index]];
    const scopeIds = new Set(scope.map((club) => club.id));
    const otherScopeIds = list.order.filter((existing) => !scopeIds.has(existing));
    onChange({ ...list, order: [...otherScopeIds, ...ids] });
  };

  const toggle = (id: string) => onChange({
    ...list,
    hidden: list.hidden.includes(id) ? list.hidden.filter((existing) => existing !== id) : [...list.hidden, id],
  });
  const pin = (id: string) => onChange({ ...list, order: [id, ...list.order.filter((existing) => existing !== id)] });

  return <div className="space-y-3 text-sm">
    <p className="text-xs text-slate-600">Order or hide cards on this page. Search and filters use this list. Edit club details in the registry; customized club pages have their own Puck content.</p>
    <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a club to pin or hide" aria-label="Find a club in the page order" className="w-full rounded border border-slate-300 px-3 py-2 text-sm dark:bg-[#071120]" />
    <div className="max-h-72 space-y-2 overflow-y-auto">
      {visible.slice(0, visibleCount).map((club, index) => <div key={club.id} className="rounded-lg border border-slate-200 p-2">
        <div className="font-semibold leading-snug">{club.name}</div>
        <div className="mt-2 flex items-center gap-1">
          <button type="button" aria-label={`Move ${club.name} up`} title="Move up" disabled={readOnly || Boolean(deferredQuery) || index === 0} onClick={() => move(club.id, -1)} className="rounded border p-1 disabled:opacity-40"><ArrowUp className="h-3.5 w-3.5" /></button>
          <button type="button" aria-label={`Move ${club.name} down`} title="Move down" disabled={readOnly || Boolean(deferredQuery) || index === ordered.length - 1} onClick={() => move(club.id, 1)} className="rounded border p-1 disabled:opacity-40"><ArrowDown className="h-3.5 w-3.5" /></button>
          {deferredQuery && <button type="button" disabled={readOnly} onClick={() => pin(club.id)} className="rounded border px-2 py-1 text-xs disabled:opacity-40">Pin first</button>}
          <label className="ml-auto flex items-center gap-1.5 text-xs"><input type="checkbox" checked={!list.hidden.includes(club.id)} disabled={readOnly} onChange={() => toggle(club.id)} />Show</label>
        </div>
      </div>)}
    </div>
    {visible.length > visibleCount && <button type="button" onClick={() => setVisibleCount((count) => count + 40)} className="w-full rounded border px-3 py-2 text-xs font-semibold">Show more clubs</button>}
    <button type="button" disabled={readOnly} onClick={() => setDrawerOpen(true)} className="w-full rounded-lg bg-[#0B2240] px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">Manage clubs, including archive</button>
    <p className="text-xs text-slate-500">{DATABASE_REGISTRY?'Changes save as shared drafts. Public updates need administrator publication.':'Changes are saved in this browser. Public updates need deployment.'}</p>
    {drawerOpen && createPortal(<Suspense fallback={null}><AddEntityDrawer open onClose={() => setDrawerOpen(false)} initialTab="manage" defaultCampusSlug={page.kind === 'campus' ? page.campusSlug : undefined} /></Suspense>, document.body)}
  </div>;
}
