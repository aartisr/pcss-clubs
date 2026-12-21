import { GENERATED_IMAGES, type Club } from '../data/registry';

export interface DirectoryClubList {
  order: string[];
  hidden: string[];
}

export const emptyDirectoryClubList = (): DirectoryClubList => ({ order: [], hidden: [] });

export const DIRECTORY_CONTENT_DEFAULTS = {
  heroImage: GENERATED_IMAGES.campusHero,
  heroImageAlt: 'Pioneer Charter School of Science campus courtyard',
  guestHint: 'No sign-in needed to browse. Use a school account when you want to save clubs.',
  directoryTitle: 'Club Directory',
  directoryDescription: 'Find a club by name, or narrow the list when you need to.',
  searchPlaceholder: 'Search clubs',
  emptyTitle: 'No clubs match these filters',
  emptyDescription: 'Adjust your campus selection, meeting day, or discipline filter to view other Pioneer organizations.',
  emptyActionLabel: 'Show All Clubs',
};

/** New registry clubs appear automatically after any manually ordered clubs. */
export function arrangeDirectoryClubs(clubs: Club[], list?: DirectoryClubList): Club[] {
  if (!list) return clubs;
  const hidden = new Set(list.hidden);
  const rank = new Map(list.order.map((id, index) => [id, index]));
  return clubs.filter((club) => !hidden.has(club.id)).sort((a, b) =>
    (rank.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b.id) ?? Number.MAX_SAFE_INTEGER)
  );
}
