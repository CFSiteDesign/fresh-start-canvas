// Getting a design or a video onto their phone: the share sheet where there is one (Save Image, Save Video, or all
// of them at once), a download where there isn't. Call share straight from a tap: phones only open the sheet then,
// so make the files first.

export const canShareFiles = (files: File[]) =>
  files.length > 0 && typeof navigator !== "undefined" && !!navigator.canShare?.({ files });

/** A phone or tablet, where the share sheet saves to the camera roll. A laptop's share sheet can't, so it downloads. */
export const onPhone = () =>
  typeof navigator !== "undefined" &&
  (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));

/** Save to the camera roll from here: a phone that can share these files. */
export const canSaveToPhone = (files: File[]) => onPhone() && canShareFiles(files);

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Share sheet on a phone, else one download per file. Resolves false when they closed the sheet. */
export async function saveFiles(files: File[]): Promise<boolean> {
  if (canSaveToPhone(files)) {
    try {
      await navigator.share({ files, title: "Mad Monkey" });
      return true;
    } catch {
      return false;
    }
  }
  files.forEach((f, i) => setTimeout(() => download(f, f.name), i * 400));
  return true;
}

export const fileSlug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "mad-monkey";
