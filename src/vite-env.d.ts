/// <reference types="vite/client" />

interface ImportMetaEnv {
  VITE_GIT_DESCRIBE: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
