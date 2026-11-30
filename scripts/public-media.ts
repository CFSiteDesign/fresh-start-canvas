import type { Plugin } from "vite";

// Public files aren't imports, so Vite doesn't automatically apply its base to
// their URLs. Limit this to our public media folders, never navigation/API URLs.
export function prefixPublicMedia(code: string, base: string): string {
  if (base === "/" || base === "") return code;
  const prefix = base.endsWith("/") ? base : `${base}/`;
  return code.replace(
    /(["'`])\/(stories|brand|ambassador|packs|plans|posters)(?=\/|["'`])/g,
    (_, quote: string, folder: string) => `${quote}${prefix}${folder}`,
  ).replace(
    /(["'`])\/(manifest\.webmanifest|favicon\.ico)(?=["'`])/g,
    (_, quote: string, filename: string) => `${quote}${prefix}${filename}`,
  );
}

export function publicMediaBase(): Plugin {
  let base = "/";
  let root = "";
  return {
    name: "concierge-public-media-base",
    enforce: "pre",
    configResolved(config) {
      base = config.base;
      root = config.root.replaceAll("\\", "/");
    },
    transform(code, id) {
      const file = id.split("?")[0]?.replaceAll("\\", "/");
      if (!file || !/\.[cm]?[jt]sx?$/.test(file)) return null;
      if (!file.startsWith(`${root}/src/`) && !file.startsWith(`${root}/supabase/functions/_shared/`)) return null;
      const transformed = prefixPublicMedia(code, base);
      return transformed === code ? null : { code: transformed, map: null };
    },
  };
}