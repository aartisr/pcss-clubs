interface ImportMetaEnv {
  readonly VITE_SITE_REVIEW_STATUS?: string;
  readonly VITE_AUTH_ORIGIN?: string;
  readonly VITE_REGISTRY_BACKEND?: string;
  readonly VITE_REGISTRY_PUBLICATION_ENABLED?: string;
  readonly VITE_PUBLIC_ENV?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.css' {}
