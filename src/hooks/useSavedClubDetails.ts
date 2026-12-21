import { useEffect, useState } from 'react';
import type { Club } from '../data/registry';
import { fetchClubPage } from '../data/registryApi';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function useSavedClubDetails(enabled:boolean, ids:string[]):Club[] {
  const key=ids.join(',');
  const [result,setResult]=useState<{key:string;items:Club[]}>({key:'',items:[]});
  useEffect(()=>{
    if (!enabled || !key) return;
    const valid=ids.filter((id)=>uuid.test(id)).slice(0,50);
    if (!valid.length) return;
    const controller=new AbortController();
    void fetchClubPage(new URLSearchParams({ids:valid.join(','),limit:'50'}),controller.signal)
      .then((page)=>{if (!controller.signal.aborted) setResult({key,items:page.items});})
      .catch(()=>{if (!controller.signal.aborted) setResult({key,items:[]});});
    return ()=>controller.abort();
  },[enabled,key]);
  return enabled && result.key===key ? result.items : [];
}
