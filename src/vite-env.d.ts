interface ImportMetaEnv {
  readonly VITE_SITE_REVIEW_STATUS?: string;
  readonly VITE_AUTH_ORIGIN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.css' {}
