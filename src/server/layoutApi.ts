import { editorSession } from './auth.js';
import { createPageLayoutService } from './pageLayoutService.js';
import type { PageLayoutStore, PageRef } from './pageLayoutPort.js';
import { validatePageLayout } from './pageLayoutValidation.js';
import { triggerRebuild } from './registryApi.js';

function pageFromUrl(url: URL): PageRef | null {
  const kind = url.searchParams.get('kind');
  const campusSlug = url.searchParams.get('campusSlug');
  const clubSlug = url.searchParams.get('clubSlug');
  if (kind === 'home' || kind === 'credits') return { kind };
  if (kind === 'campus' && campusSlug) return { kind, campusSlug };
  if (kind === 'club' && campusSlug && clubSlug) return { kind, campusSlug, clubSlug };
  return null;
}

export function createLayoutHandler(store: PageLayoutStore = createPageLayoutService()) {
  return async (request: Request): Promise<Response> => {
  const headers = {'Content-Type':'application/json','Cache-Control':'no-store'};
  try {
    if (!(await store.ready())) return Response.json({error:'Page layout storage is unavailable.'},{status:503,headers});
    const url=new URL(request.url);
    const ref=pageFromUrl(url);
    if (!ref) return Response.json({error:'Invalid page reference.'},{status:400,headers});
    const editor=editorSession(request);
    if (request.method==='GET') return Response.json(await store.read(ref,Boolean(editor)),{headers});
    if (request.method!=='PUT' && request.method!=='DELETE' && request.method!=='POST') return Response.json({error:'Method not allowed.'},{status:405,headers});
    if (!editor) return Response.json({error:'Editor sign-in required.'},{status:401,headers});
    if (request.method==='POST' && !editor.admin) return Response.json({error:'Administrator access required.'},{status:403,headers});
    if (request.headers.get('origin')!==url.origin) return Response.json({error:'Invalid request origin.'},{status:403,headers});
    const raw=await request.text();
    if (raw.length>300000) return Response.json({error:'Layout too large.'},{status:413,headers});
    let body: {data?:unknown;version?:number|null};
    try { body=JSON.parse(raw); } catch { return Response.json({error:'Invalid JSON.'},{status:400,headers}); }
    if (body.version!==null && (!Number.isSafeInteger(body.version) || Number(body.version)<1)) return Response.json({error:'Invalid version.'},{status:400,headers});
    if (request.method==='DELETE') return Response.json(await store.reset(ref,body.version ?? null,editor.sub),{headers});
    if (request.method==='POST') {
      if (process.env.VERCEL_ENV==='production' && !process.env.VERCEL_DEPLOY_HOOK_URL) return Response.json({error:'Public rebuild hook is not configured.'},{status:503,headers});
      const result=await store.publish(ref,body.version ?? null,editor.sub);
      if (process.env.VERCEL_ENV==='production') {
        const rebuild=await triggerRebuild(headers);
        if (!rebuild.ok) return Response.json({...result,rebuildPending:true},{status:202,headers});
      }
      return Response.json(result,{headers});
    }
    validatePageLayout(ref,body.data);
    return Response.json(await store.save(ref,body.data,body.version ?? null,editor.sub),{headers});
  } catch (error) {
    const code=typeof error==='object' && error && 'code' in error ? String(error.code) : '';
    const status=code==='NOT_FOUND'?404:code==='VERSION_CONFLICT'?412:code==='VALIDATION'?400:code==='PUBLICATION_BLOCKED'?409:500;
    if (status===500) console.error('[registry-layout] request failed',error);
    return Response.json({error:status===500?'Layout request failed.':error instanceof Error?error.message:'Layout request failed.'},{status,headers});
  }
  };
}

export const layoutHandler = createLayoutHandler();
