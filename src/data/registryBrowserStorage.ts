import { INITIAL_CAMPUSES, INITIAL_CLUBS, type Campus, type Club } from './registry';
import { validateRegistry } from './registryModel';
import { refreshSeedClubDetails } from './registryMigrations';

export const CAMPUSES_KEY = 'pcss_registry_campuses_v1';
export const CLUBS_KEY = 'pcss_registry_clubs_v1';

export function browserStorage(): Storage | null {
  try { return window.localStorage; }
  catch { return null; }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = browserStorage()?.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch { return fallback; }
}

export function readBrowserCampuses(): Campus[] {
  const saved = readJson<Campus[]>(CAMPUSES_KEY, INITIAL_CAMPUSES);
  return Array.isArray(saved) && !validateRegistry(saved, []) ? saved : INITIAL_CAMPUSES;
}

export function readBrowserClubs(campuses: Campus[]): Club[] {
  const fallback = INITIAL_CLUBS.filter((club) => campuses.some((campus) => campus.slug === club.campusSlug));
  const saved = readJson<Club[]>(CLUBS_KEY, fallback);
  return Array.isArray(saved) && !validateRegistry(campuses, saved) ? refreshSeedClubDetails(saved) : fallback;
}

function writeJson(key: string, value: unknown): void {
  try { browserStorage()?.setItem(key, JSON.stringify(value)); } catch { /* Storage is optional. */ }
}
export function writeBrowserCampuses(campuses: Campus[]): void { writeJson(CAMPUSES_KEY, campuses); }
export function writeBrowserClubs(clubs: Club[]): void { writeJson(CLUBS_KEY, clubs); }
