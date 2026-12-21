import { PAGE_BLOCK_TYPES } from '../puck/pageBlockTypes.js';
import type { PageRef } from './pageLayoutPort.js';

function invalid(message: string): never {
  throw Object.assign(new Error(message), { code: 'VALIDATION' });
}

/** Validate the Puck document before any storage adapter receives it. */
export function validatePageLayout(page: PageRef, data: unknown): void {
  if (!data || typeof data !== 'object' || Array.isArray(data)) invalid('Expected an object.');
  const value = data as Record<string, unknown>;
  if (!value.root || !Array.isArray(value.content) || value.content.length > 100 || JSON.stringify(data).length > 250000) invalid('Invalid or oversized page layout.');
  const blocks = value.content as Array<Record<string, unknown>>;
  if (!blocks.every((block) => block && typeof block === 'object' &&
    typeof block.type === 'string' && PAGE_BLOCK_TYPES.includes(block.type as typeof PAGE_BLOCK_TYPES[number]) &&
    block.props && typeof block.props === 'object' && !Array.isArray(block.props) &&
    typeof (block.props as Record<string, unknown>).id === 'string')) invalid('Invalid page blocks.');
  const count = (type: string) => blocks.filter((block) => block.type === type).length;
  if ((page.kind === 'home' || page.kind === 'campus') && (count('DirectoryExperience') !== 1 || count('CreditsExperience') !== 0)) invalid('Directory page needs one directory block.');
  if (page.kind === 'credits' && (count('CreditsExperience') !== 1 || count('DirectoryExperience') !== 0)) invalid('Credits page needs one credits block.');
  if (page.kind === 'club' && (!blocks.length || count('DirectoryExperience') || count('CreditsExperience'))) invalid('Invalid club page blocks.');
}
