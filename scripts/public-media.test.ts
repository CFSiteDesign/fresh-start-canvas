import { describe, expect, it } from "vitest";
import { createServer } from "vite";
import { prefixPublicMedia, publicMediaBase } from "./public-media";

describe("public media for a subfolder deployment", () => {
  const base = "/all-in/concierge/";

  it("prefixes sign-in photographs and logos", () => {
    expect(prefixPublicMedia('const photo = "/stories/cambodia-kohrong.jpg"; const logo = "/brand/app-icon-192.png";', base))
      .toBe('const photo = "/all-in/concierge/stories/cambodia-kohrong.jpg"; const logo = "/all-in/concierge/brand/app-icon-192.png";');
  });

  it("prefixes dynamic video and poster paths from shared portal modules", () => {
    expect(prefixPublicMedia('const video = `/ambassador/reels/${trip}-${kind}.mp4`; const poster = `/ambassador/reels/${trip}-${kind}.jpg`;', base))
      .toBe('const video = `/all-in/concierge/ambassador/reels/${trip}-${kind}.mp4`; const poster = `/all-in/concierge/ambassador/reels/${trip}-${kind}.jpg`;');
  });

  it("prefixes a video directory before filenames are appended", () => {
    expect(prefixPublicMedia('const BASE = "/ambassador/videos";', base))
      .toBe('const BASE = "/all-in/concierge/ambassador/videos";');
  });

  it("prefixes downloads and the manifest", () => {
    expect(prefixPublicMedia('const paths = ["/packs/exeter.pdf", "/plans/liverpool.pdf", "/posters/exeter.jpg", "/manifest.webmanifest"];', base))
      .toBe('const paths = ["/all-in/concierge/packs/exeter.pdf", "/all-in/concierge/plans/liverpool.pdf", "/all-in/concierge/posters/exeter.jpg", "/all-in/concierge/manifest.webmanifest"];');
  });

  it("leaves API, navigation, external URLs, and already-prefixed media unchanged", () => {
    const code = 'const urls = ["/admin", "/ambassadors", "/api/public/test", "https://example.com/stories/photo.jpg", "//example.com/stories/photo.jpg", "/all-in/concierge/stories/photo.jpg"];';
    expect(prefixPublicMedia(code, base)).toBe(code);
  });

  it("keeps root-hosted previews and Lovable deployments unchanged", () => {
    const code = 'const video = `/ambassador/videos/${id}.mp4`;';
    expect(prefixPublicMedia(code, "/")).toBe(code);
  });

  it("is idempotent and accepts a base without a trailing slash", () => {
    const code = 'const photo = "/stories/logo-white.png";';
    const once = prefixPublicMedia(code, "/all-in/concierge");
    expect(once).toBe('const photo = "/all-in/concierge/stories/logo-white.png";');
    expect(prefixPublicMedia(once, base)).toBe(once);
  });

  it("prefixes the favicon", () => {
    expect(prefixPublicMedia('const icon = "/favicon.ico";', base))
      .toBe('const icon = "/all-in/concierge/favicon.ico";');
  });

  it("applies the configured base to real shared video-library code through Vite", async () => {
    const server = await createServer({
      configFile: false,
      base,
      plugins: [publicMediaBase()],
      optimizeDeps: { noDiscovery: true, include: [] },
      server: { middlewareMode: true, watch: null },
    });
    try {
      // Vite's HTTP middleware removes the mount prefix before transformRequest.
      const result = await server.transformRequest("/supabase/functions/_shared/portal/library.ts");
      expect(result?.code).toContain("/all-in/concierge/ambassador/library/");
      expect(result?.code).not.toMatch(/(["'`])\/ambassador\/library\//);
    } finally {
      await server.close();
    }
  });
});