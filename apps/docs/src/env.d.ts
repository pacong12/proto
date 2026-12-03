/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>;
  export default component;
}

/** Enabled networks with a mark in public/chains, injected by .vitepress/config.ts. */
declare const __GOTON_NETWORKS__: Array<{ name: string; slug: string; chainId: number }>;
