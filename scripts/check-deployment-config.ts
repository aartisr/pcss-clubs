import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

/** Production must use the shared registry and fail before deployment if its wiring is incomplete. */
export function deploymentConfigIssues(env: NodeJS.ProcessEnv): string[] {
  if (env.VERCEL_ENV !== 'production') return [];
  const issues: string[] = [];
  if (env.VITE_REGISTRY_BACKEND !== 'database') issues.push('VITE_REGISTRY_BACKEND must be database in Vercel Production.');
  if (env.VITE_PUBLIC_ENV !== 'production') issues.push('VITE_PUBLIC_ENV must be production in Vercel Production.');
  try {
    const url = new URL(env.DATABASE_URL || '');
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.pathname.slice(1)) throw new Error();
  } catch { issues.push('DATABASE_URL must be a valid PostgreSQL URL in Vercel Production.'); }
  const serverPublishes = env.REGISTRY_PUBLICATION_ENABLED === 'true';
  const browserPublishes = env.VITE_REGISTRY_PUBLICATION_ENABLED === 'true';
  if (serverPublishes !== browserPublishes) issues.push('Server and browser publication flags must match.');
  if (serverPublishes) {
    if (!env.OIDC_REGISTRY_ADMIN_SUBJECTS?.trim()) issues.push('OIDC_REGISTRY_ADMIN_SUBJECTS is required for publication.');
    try { if (new URL(env.VERCEL_DEPLOY_HOOK_URL || '').protocol !== 'https:') throw new Error(); }
    catch { issues.push('VERCEL_DEPLOY_HOOK_URL must be HTTPS when publication is enabled.'); }
  }
  return issues;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const issues = deploymentConfigIssues(process.env);
  for (const issue of issues) console.error(`Deployment preflight: ${issue}`);
  if (issues.length) process.exitCode = 1;
  else console.log(process.env.VERCEL_ENV === 'production' ? 'Production deployment preflight passed.' : 'Deployment preflight skipped outside Vercel Production.');
}
