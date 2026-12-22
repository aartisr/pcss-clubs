/** The registry update contract shared by the editor and PostgreSQL adapter. */
export const SCHOOL_EDITABLE_KEYS = ['name', 'shortName', 'slug', 'city', 'address', 'gradesServed', 'foundedYear', 'themeColor'] as const;
export const CLUB_EDITABLE_KEYS = ['name', 'slug', 'campusSlug', 'category', 'shortDescription', 'advisorName', 'advisorEmail', 'studentLead', 'meetingDays', 'meetingTime', 'roomNumber', 'memberCount', 'coverImage', 'openEnrollment'] as const;

export function editableRegistryDraft(kind: 'school' | 'club', record: object): Record<string, unknown> {
  const keys = kind === 'school' ? SCHOOL_EDITABLE_KEYS : CLUB_EDITABLE_KEYS;
  const source = record as Record<string, unknown>;
  return Object.fromEntries(keys.filter((key) => Object.hasOwn(source, key)).map((key) => [key, source[key]]));
}
