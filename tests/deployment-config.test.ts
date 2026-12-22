import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deploymentConfigIssues } from '../scripts/check-deployment-config.ts';

test('Production requires shared database and environment identity', () => {
  assert.deepEqual(deploymentConfigIssues({ VERCEL_ENV: 'preview' }), []);
  const base = { VERCEL_ENV: 'production', VITE_REGISTRY_BACKEND: 'database', VITE_PUBLIC_ENV: 'production', DATABASE_URL: 'postgresql://user:password@db.example/pcss', REGISTRY_PUBLICATION_ENABLED: 'false', VITE_REGISTRY_PUBLICATION_ENABLED: 'false' };
  assert.deepEqual(deploymentConfigIssues(base), []);
  assert.ok(deploymentConfigIssues({ ...base, VITE_REGISTRY_BACKEND: 'browser' }).some((issue) => issue.includes('VITE_REGISTRY_BACKEND')));
  assert.ok(deploymentConfigIssues({ ...base, DATABASE_URL: '' }).some((issue) => issue.includes('DATABASE_URL')));
  assert.ok(deploymentConfigIssues({ ...base, VITE_PUBLIC_ENV: 'staging' }).some((issue) => issue.includes('VITE_PUBLIC_ENV')));
});

test('Production publication requires matching flags, administrator, and rebuild hook', () => {
  const base = { VERCEL_ENV: 'production', VITE_REGISTRY_BACKEND: 'database', VITE_PUBLIC_ENV: 'production', DATABASE_URL: 'postgresql://user:password@db.example/pcss', REGISTRY_PUBLICATION_ENABLED: 'true', VITE_REGISTRY_PUBLICATION_ENABLED: 'true', OIDC_REGISTRY_ADMIN_SUBJECTS: 'approved-subject', VERCEL_DEPLOY_HOOK_URL: 'https://api.vercel.com/rebuild' };
  assert.deepEqual(deploymentConfigIssues(base), []);
  assert.ok(deploymentConfigIssues({ ...base, VITE_REGISTRY_PUBLICATION_ENABLED: 'false' }).some((issue) => issue.includes('flags')));
  assert.ok(deploymentConfigIssues({ ...base, OIDC_REGISTRY_ADMIN_SUBJECTS: '' }).some((issue) => issue.includes('ADMIN_SUBJECTS')));
  assert.ok(deploymentConfigIssues({ ...base, VERCEL_DEPLOY_HOOK_URL: 'http://example.com' }).some((issue) => issue.includes('DEPLOY_HOOK')));
});
