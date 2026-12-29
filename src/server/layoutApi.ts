import { editorSession } from './auth.js';
import { jsonResponse } from './http.js';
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
  try {
    if (!(await store.ready())) return jsonResponse({error:'Page layout storage is unavailable.'},503);
    const url=new URL(request.url);
    const ref=pageFromUrl(url);
    if (!ref) return jsonResponse({error:'Invalid page reference.'},400);
    const editor=editorSession(request);
    if (request.method==='GET') return jsonResponse(await store.read(ref,Boolean(editor)));
    if (request.method!=='PUT' && request.method!=='DELETE' && request.method!=='POST') return jsonResponse({error:'Method not allowed.'},405);
    if (!editor) return jsonResponse({error:'Editor sign-in required.'},401);
    if (request.method==='POST' && !editor.admin) return jsonResponse({error:'Administrator access required.'},403);
    if (request.headers.get('origin')!==url.origin) return jsonResponse({error:'Invalid request origin.'},403);
    const raw=await request.text();
    if (raw.length>300000) return jsonResponse({error:'Layout too large.'},413);
    let body: {data?:unknown;version?:number|null};
    try { body=JSON.parse(raw); } catch { return jsonResponse({error:'Invalid JSON.'},400); }
    if (body.version!==null && (!Number.isSafeInteger(body.version) || Number(body.version)<1)) return jsonResponse({error:'Invalid version.'},400);
    if (request.method==='DELETE') return jsonResponse(await store.reset(ref,body.version ?? null,editor.sub));
    if (request.method==='POST') {
      if (process.env.VERCEL_ENV==='production' && !process.env.VERCEL_DEPLOY_HOOK_URL) return jsonResponse({error:'Public rebuild hook is not configured.'},503);
      const result=await store.publish(ref,body.version ?? null,editor.sub);
      if (process.env.VERCEL_ENV==='production') {
        const rebuild=await triggerRebuild();
        if (!rebuild.ok) return jsonResponse({...result,rebuildPending:true},202);
      }
      return jsonResponse(result);
    }
    validatePageLayout(ref,body.data);
    return jsonResponse(await store.save(ref,body.data,body.version ?? null,editor.sub));
  } catch (error) {
    const code=typeof error==='object' && error && 'code' in error ? String(error.code) : '';
    const status=code==='NOT_FOUND'?404:code==='VERSION_CONFLICT'?412:code==='VALIDATION'?400:code==='PUBLICATION_BLOCKED'?409:500;
    if (status===500) console.error('[registry-layout] request failed',error);
    return jsonResponse({error:status===500?'Layout request failed.':error instanceof Error?error.message:'Layout request failed.'},status);
  }
  };
}

export const layoutHandler = createLayoutHandler();
