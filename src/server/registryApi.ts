import { editorSession } from './auth.js';
import { registryConfigured, type RegistryCommand } from './registryDb.js';
import { createRegistryService } from './registryService.js';

const errorStatus: Record<string, number> = { VALIDATION:400, UNAUTHENTICATED:401, FORBIDDEN:403, NOT_FOUND:404, SLUG_CONFLICT:409, ROUTE_CONFLICT:409, VERSION_CONFLICT:412, DEPENDENTS_EXIST:409, PUBLICATION_BLOCKED:409 };
export async function registryHandler(request: Request): Promise<Response> {
  const headers = { 'Content-Type':'application/json', 'Cache-Control':'no-store' };
  try {
    const registry=createRegistryService();
    if (!registryConfigured() || !(await registry.ready())) return Response.json({ code:'UNAVAILABLE', error:'Registry database is unavailable.' },{status:503,headers});
    if (request.method === 'GET') {
      const editor = editorSession(request);
      const params=new URL(request.url).searchParams;
      if (params.get('view') === 'permissions') return Response.json({editor:Boolean(editor),admin:Boolean(editor?.admin),subject:editor?.sub ?? null},{headers});
      return Response.json(params.has('view') ? await registry.query(params,Boolean(editor),Boolean(editor?.admin)) : await registry.snapshot(Boolean(editor)),{headers});
    }
    if (request.method !== 'POST') return Response.json({code:'METHOD_NOT_ALLOWED'},{status:405,headers});
    if (request.headers.get('origin') !== new URL(request.url).origin) return Response.json({code:'FORBIDDEN',error:'Invalid request origin.'},{status:403,headers});
    const editor = editorSession(request);
    if (!editor) return Response.json({code:'UNAUTHENTICATED',error:'Editor sign-in required.'},{status:401,headers});
    if (Number(request.headers.get('content-length') || 0) > 550000) return Response.json({code:'VALIDATION',error:'Request too large.'},{status:413,headers});
    const body = await request.text();
    if (body.length > 550000) return Response.json({code:'VALIDATION',error:'Request too large.'},{status:413,headers});
    let command: RegistryCommand;
    try { command = JSON.parse(body); } catch { return Response.json({code:'VALIDATION',error:'Invalid JSON.'},{status:400,headers}); }
    if (command.action !== 'import' && body.length > 65536) return Response.json({code:'VALIDATION',error:'Request too large.'},{status:413,headers});
    if (command.action === 'import') {
      if (!editor.admin) return Response.json({code:'FORBIDDEN',error:'Administrator access required.'},{status:403,headers});
      const source=command as RegistryCommand & {snapshot?:string;dryRun?:boolean};
      if (typeof source.snapshot!=='string') return Response.json({code:'VALIDATION',error:'Snapshot JSON required.'},{status:400,headers});
      return Response.json(await registry.importSnapshot(source.snapshot,source.dryRun===true,source.expectedRevision,editor.sub),{headers});
    }
    if (command.action === 'rebuildPublicPages') {
      if (!editor.admin) return Response.json({code:'FORBIDDEN',error:'Administrator access required.'},{status:403,headers});
      return triggerRebuild(headers);
    }
    if (process.env.VERCEL_ENV === 'production' && process.env.REGISTRY_PUBLICATION_ENABLED === 'true' && !process.env.VERCEL_DEPLOY_HOOK_URL) {
      return Response.json({code:'UNAVAILABLE',error:'Public rebuild hook is not configured.'},{status:503,headers});
    }
    const result = await registry.command(command,editor.sub,editor.admin,request.headers.get('idempotency-key') || undefined);
    const publicChange = command.action.startsWith('publish') || (command.action.startsWith('archive') && typeof result==='object' && result !== null && 'wasPublished' in result && result.wasPublished===true) || (['updateSchool','updateClub','moveClub'].includes(command.action) && typeof result==='object' && result !== null && 'status' in result && result.status==='published');
    if (publicChange && process.env.VERCEL_ENV === 'production' && process.env.REGISTRY_PUBLICATION_ENABLED === 'true') {
      const rebuilt = await triggerRebuild(headers);
      if (!rebuilt.ok) return Response.json({...result as object,rebuildPending:true},{status:202,headers});
    }
    return Response.json(result,{headers});
  } catch (error) {
    const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : 'INTERNAL';
    const pgCode = code === '23505' ? 'SLUG_CONFLICT' : code === '23503' ? 'DEPENDENTS_EXIST' : code === '23514' ? 'VALIDATION' : code;
    const status = errorStatus[pgCode] || 500;
    if (status === 500) console.error('[registry] request failed',error);
    return Response.json({code:pgCode,error:status === 500 ? 'Registry request failed.' : error instanceof Error ? error.message : 'Registry request failed.'},{status,headers});
  }
}

export async function triggerRebuild(headers: Record<string,string>): Promise<Response> {
  const url=process.env.VERCEL_DEPLOY_HOOK_URL;
  if (!url || !url.startsWith('https://')) return Response.json({error:'Public rebuild hook is not configured.'},{status:503,headers});
  try {
    const response=await fetch(url,{method:'POST',signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw new Error(`Deploy hook returned ${response.status}`);
    return Response.json({queued:true},{headers});
  } catch (error) {
    console.error('[registry] public rebuild request failed',error);
    return Response.json({error:'Change saved, but public rebuild has not started. Retry the rebuild.'},{status:503,headers});
  }
}
