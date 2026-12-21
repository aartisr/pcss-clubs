// Set to true only after the checked-in club, advisor, schedule, and media details
// have been replaced with verified, approved public content.
export const PUBLIC_CONTENT_VERIFIED = false;
export const PUBLIC_CONTENT_INDEXABLE = import.meta.env && import.meta.env.VITE_REGISTRY_BACKEND === 'database'
  ? import.meta.env.VITE_REGISTRY_PUBLICATION_ENABLED === 'true' && import.meta.env.VITE_PUBLIC_ENV === 'production'
  : PUBLIC_CONTENT_VERIFIED;
