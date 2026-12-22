import { useCallback, useEffect, useRef, useState } from 'react';
import type { Data } from '@measured/puck';
import { DATABASE_REGISTRY } from '../data/registryApi';
import { pageKey, type PageReference } from '../puck/pageModel';
import { pageLayoutClient, type PageLayoutClient } from '../data/pageLayoutClient';

export function useSharedLayout(page: PageReference | null, fallback: Data | null, client: PageLayoutClient = pageLayoutClient) {
  const key=page ? pageKey(page) : '';
  const [stored,setStored]=useState<{key:string;data:Data|null}|null>(null);
  const [error,setError]=useState('');
  const [readToken,setReadToken]=useState(0);
  const [readState,setReadState]=useState({key,loading:DATABASE_REGISTRY && Boolean(page)});
  const version=useRef<number|null>(null);
  useEffect(() => {
    setStored(null); version.current=null; setError('');
    if (!DATABASE_REGISTRY || !page) { setReadState({key,loading:false}); return; }
    setReadState({key,loading:true});
    const controller = new AbortController();
    client.read(page,controller.signal).then((body) => {
      if (!controller.signal.aborted) { version.current=body.version; setStored({key,data:body.data}); setReadToken((value)=>value+1); setReadState({key,loading:false}); }
    }).catch((cause) => { if (!controller.signal.aborted) { setError(cause instanceof Error?cause.message:'Could not load page layout.'); setReadState({key,loading:false}); } });
    return () => controller.abort();
  },[key,client]);
  const save=useCallback(async (next:Data):Promise<void> => {
    if (!DATABASE_REGISTRY || !page) return;
    const body=await client.save(page,next,version.current);
    version.current=body.version; setStored({key,data:next}); setError('');
  },[key,client]);
  const reset=useCallback(async ():Promise<void> => {
    if (!DATABASE_REGISTRY || !page) return;
    const body=await client.reset(page,version.current);
    version.current=body.version; setStored({key,data:null}); setError('');
  },[key,client]);
  const publish=useCallback(async ():Promise<void> => {
    if (!DATABASE_REGISTRY || !page) return;
    const body=await client.publish(page,version.current);
    version.current=body.version; setError('');
  },[key,client]);
  return {data:stored?.key===key ? stored.data ?? fallback : fallback,error,loading:DATABASE_REGISTRY && Boolean(page) && (readState.key!==key || readState.loading),readToken,save,reset,publish};
}
