import { useCallback, useEffect, useRef, useState } from 'react';
import type { Data } from '@measured/puck';
import { DATABASE_REGISTRY } from '../data/registryApi';
import { pageKey, type PageReference } from '../puck/pageModel';
import { pageLayoutClient, type PageLayoutClient } from '../data/pageLayoutClient';

export function useSharedLayout(page: PageReference | null, fallback: Data | null, client: PageLayoutClient = pageLayoutClient) {
  const key=page ? pageKey(page) : '';
  const [stored,setStored]=useState<{key:string;data:Data|null}|null>(null);
  const [error,setError]=useState('');
  const version=useRef<number|null>(null);
  useEffect(() => {
    setStored(null); version.current=null; setError('');
    if (!DATABASE_REGISTRY || !page) return;
    const controller = new AbortController();
    client.read(page,controller.signal).then((body) => {
      if (!controller.signal.aborted) { version.current=body.version; setStored({key,data:body.data}); }
    }).catch((cause) => { if (!controller.signal.aborted) setError(cause instanceof Error?cause.message:'Could not load page layout.'); });
    return () => controller.abort();
  },[key,client]);
  const save=useCallback(async (next:Data):Promise<void> => {
    if (!DATABASE_REGISTRY || !page) return;
    const body=await client.save(page,next,version.current);
    version.current=body.version; setStored({key,data:next});
  },[key,client]);
  const reset=useCallback(async ():Promise<void> => {
    if (!DATABASE_REGISTRY || !page) return;
    const body=await client.reset(page,version.current);
    version.current=body.version; setStored({key,data:null});
  },[key,client]);
  const publish=useCallback(async ():Promise<void> => {
    if (!DATABASE_REGISTRY || !page) return;
    const body=await client.publish(page,version.current);
    version.current=body.version;
  },[key,client]);
  return {data:stored?.key===key ? stored.data ?? fallback : fallback,error,save,reset,publish};
}
