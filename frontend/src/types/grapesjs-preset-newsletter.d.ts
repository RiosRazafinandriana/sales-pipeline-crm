declare module "grapesjs-preset-newsletter" {
  import type { Plugin } from "grapesjs";

  const newsletterPreset: Plugin;
  export default newsletterPreset;
}

declare module "grapesjs/locale/fr.mjs" {
  const messages: Record<string, unknown>;
  export default messages;
}
