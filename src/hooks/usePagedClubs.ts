import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Club } from '../data/registry';
import { fetchClubPage, type ClubPage } from '../data/registryApi';
import type { DirectoryClubList } from '../puck/directoryClubList';

type Filters = { campusSlugs?: string[]; category?: string; day?: string; query?: string; ids?: string[]; excludeIds?: string[]; status?: 'archived' };
type State = { key: string; items: Club[]; nextCursor: string | null; loading: boolean; error: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function queryFor(filters: Filters, limit: number, cursor?: string): URLSearchParams {
  const query = new URLSearchParams({ limit: String(limit) });
  if (filters.campusSlugs?.length) query.set('campusSlugs', filters.campusSlugs.join(','));
  if (filters.category) query.set('category', filters.category);
  if (filters.day) query.set('day', filters.day);
  if (filters.query?.trim()) query.set('q', filters.query.trim());
  if (filters.ids?.length) query.set('ids', filters.ids.join(','));
  if (filters.excludeIds?.length) query.set('excludeIds', filters.excludeIds.join(','));
  if (filters.status) query.set('status', filters.status);
  if (cursor) query.set('cursor', cursor);
  return query;
}

/** Bounded server queries with cancellation, a short search delay, and Puck's pinned/hidden IDs. */
export function usePagedClubs(enabled: boolean, filters: Filters, list?: DirectoryClubList, pageSize = 24) {
  const key = JSON.stringify([enabled,filters,list,pageSize]);
  const [state,setState] = useState<State>({key,items:[],nextCursor:null,loading:enabled,error:''});
  const request = useRef<AbortController | null>(null);
  const active = state;
  const hidden = useMemo(() => new Set(list?.hidden ?? []), [list]);
  const queryFilters = useMemo(() => ({...filters,excludeIds:[...hidden].filter((id)=>uuid.test(id)).slice(0,100)}),[key]);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    request.current?.abort();
    request.current = controller;
    setState({key,items:[],nextCursor:null,loading:true,error:''});
    const timer = setTimeout(async () => {
      try {
        const pinnedIds = (list?.order ?? []).filter((id) => uuid.test(id) && !hidden.has(id)).slice(0,100);
        const pinnedQueries = [];
        for (let i=0;i<pinnedIds.length;i+=50) pinnedQueries.push(fetchClubPage(queryFor({...queryFilters,ids:pinnedIds.slice(i,i+50)},50),controller.signal));
        const [page,...pinnedPages] = await Promise.all([fetchClubPage(queryFor(queryFilters,pageSize),controller.signal),...pinnedQueries]);
        if (controller.signal.aborted) return;
        const rank = new Map(pinnedIds.map((id,index)=>[id,index]));
        const pinned = pinnedPages.flatMap((result)=>result.items).sort((a,b)=>(rank.get(a.id)??0)-(rank.get(b.id)??0));
        const seen = new Set(pinned.map((club)=>club.id));
        setState({key,items:[...pinned,...page.items.filter((club)=>!hidden.has(club.id)&&!seen.has(club.id))],nextCursor:page.nextCursor,loading:false,error:''});
      } catch (error) {
        if (!controller.signal.aborted) setState({key,items:[],nextCursor:null,loading:false,error:error instanceof Error?error.message:'Could not load clubs.'});
      }
    },filters.query ? 180 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  },[key]);

  const loadMore = useCallback(async () => {
    if (!enabled || active.key!==key || active.loading || !active.nextCursor) return;
    const controller = request.current;
    if (!controller || controller.signal.aborted) return;
    setState((current)=>({...current,loading:true}));
    try {
      const page: ClubPage = await fetchClubPage(queryFor(queryFilters,pageSize,active.nextCursor),controller.signal);
      if (controller.signal.aborted) return;
      setState((current)=>{
        if (current.key!==key) return current;
        const seen=new Set(current.items.map((club)=>club.id));
        return {key,items:[...current.items,...page.items.filter((club)=>!hidden.has(club.id)&&!seen.has(club.id))],nextCursor:page.nextCursor,loading:false,error:''};
      });
    } catch (error) {
      if (!controller.signal.aborted) setState((current)=>({...current,loading:false,error:error instanceof Error?error.message:'Could not load clubs.'}));
    }
  },[enabled,key,active.loading,active.nextCursor,hidden]);
  return {items:state.key===key?state.items:[],nextCursor:state.key===key?state.nextCursor:null,loading:enabled && (state.key!==key || state.loading),error:state.key===key?state.error:'',loadMore};
}
