import { editorSession } from './auth.js';
import { jsonResponse } from './http.js';
import { registryConfigured, type RegistryCommand } from './registryDb.js';
import { createRegistryService } from './registryService.js';

const errorStatus: Record<string, number> = { VALIDATION:400, UNAUTHENTICATED:401, FORBIDDEN:403, NOT_FOUND:404, SLUG_CONFLICT:409, ROUTE_CONFLICT:409, VERSION_CONFLICT:412, DEPENDENTS_EXIST:409, PUBLICATION_BLOCKED:409 };
export async function registryHandler(request: Request): Promise<Response> {
  try {
    const registry=createRegistryService();
    if (!registryConfigured() || !(await registry.ready())) return jsonResponse({ code:'UNAVAILABLE', error:'Registry database is unavailable.' },503);
    if (request.method === 'GET') {
      const editor = editorSession(request);
      const params=new URL(request.url).searchParams;
      if (params.get('view') === 'permissions') return jsonResponse({editor:Boolean(editor),admin:Boolean(editor?.admin),subject:editor?.sub ?? null});
      return jsonResponse(params.has('view') ? await registry.query(params,Boolean(editor),Boolean(editor?.admin)) : await registry.snapshot(Boolean(editor)));
    }
    if (request.method !== 'POST') return jsonResponse({code:'METHOD_NOT_ALLOWED'},405);
    if (request.headers.get('origin') !== new URL(request.url).origin) return jsonResponse({code:'FORBIDDEN',error:'Invalid request origin.'},403);
    const editor = editorSession(request);
    if (!editor) return jsonResponse({code:'UNAUTHENTICATED',error:'Editor sign-in required.'},401);
    if (Number(request.headers.get('content-length') || 0) > 550000) return jsonResponse({code:'VALIDATION',error:'Request too large.'},413);
    const body = await request.text();
    if (body.length > 550000) return jsonResponse({code:'VALIDATION',error:'Request too large.'},413);
    let command: RegistryCommand;
    try { command = JSON.parse(body); } catch { return jsonResponse({code:'VALIDATION',error:'Invalid JSON.'},400); }
    if (command.action !== 'import' && body.length > 65536) return jsonResponse({code:'VALIDATION',error:'Request too large.'},413);
    if (command.action === 'import') {
      if (!editor.admin) return jsonResponse({code:'FORBIDDEN',error:'Administrator access required.'},403);
      const source=command as RegistryCommand & {snapshot?:string;dryRun?:boolean};
      if (typeof source.snapshot!=='string') return jsonResponse({code:'VALIDATION',error:'Snapshot JSON required.'},400);
      return jsonResponse(await registry.importSnapshot(source.snapshot,source.dryRun===true,source.expectedRevision,editor.sub));
    }
    if (command.action === 'rebuildPublicPages') {
      if (!editor.admin) return jsonResponse({code:'FORBIDDEN',error:'Administrator access required.'},403);
      return triggerRebuild();
    }
    if (process.env.VERCEL_ENV === 'production' && process.env.REGISTRY_PUBLICATION_ENABLED === 'true' && !process.env.VERCEL_DEPLOY_HOOK_URL) {
      return jsonResponse({code:'UNAVAILABLE',error:'Public rebuild hook is not configured.'},503);
    }
    const result = await registry.command(command,editor.sub,editor.admin,request.headers.get('idempotency-key') || undefined);
    const publicChange = command.action.startsWith('publish') || (command.action.startsWith('archive') && typeof result==='object' && result !== null && 'wasPublished' in result && result.wasPublished===true) || (['updateSchool','updateClub','moveClub'].includes(command.action) && typeof result==='object' && result !== null && 'status' in result && result.status==='published');
    if (publicChange && process.env.VERCEL_ENV === 'production' && process.env.REGISTRY_PUBLICATION_ENABLED === 'true') {
      const rebuilt = await triggerRebuild();
      if (!rebuilt.ok) return jsonResponse({...result as object,rebuildPending:true},202);
    }
    return jsonResponse(result);
  } catch (error) {
    const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : 'INTERNAL';
    const pgCode = code === '23505' ? 'SLUG_CONFLICT' : code === '23503' ? 'DEPENDENTS_EXIST' : code === '23514' ? 'VALIDATION' : code;
    const status = errorStatus[pgCode] || 500;
    if (status === 500) console.error('[registry] request failed',error);
    return jsonResponse({code:pgCode,error:status === 500 ? 'Registry request failed.' : error instanceof Error ? error.message : 'Registry request failed.'},status);
  }
}

export async function triggerRebuild(): Promise<Response> {
  const url=process.env.VERCEL_DEPLOY_HOOK_URL;
  if (!url || !url.startsWith('https://')) return jsonResponse({error:'Public rebuild hook is not configured.'},503);
  try {
    const response=await fetch(url,{method:'POST',signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw new Error(`Deploy hook returned ${response.status}`);
    return jsonResponse({queued:true});
  } catch (error) {
    console.error('[registry] public rebuild request failed',error);
    return jsonResponse({error:'Change saved, but public rebuild has not started. Retry the rebuild.'},503);
  }
}
