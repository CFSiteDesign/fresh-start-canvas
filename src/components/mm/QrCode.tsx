import { useEffect, useState } from "react";
import QRCode from "qrcode";

/** A QR code as inline SVG, ink on bone. Drawn in the browser; a square of the same size holds the space until then. */
export function QrCode({ value, size = 168, label, dark = "#0a0a0a", light = "#f5efe2" }: { value: string; size?: number; label: string; dark?: string; light?: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void QRCode.toString(value, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark, light } }).then((s) => live && setSvg(s));
    return () => {
      live = false;
    };
  }, [value, dark, light]);
  return svg ? (
    <div role="img" aria-label={label} style={{ width: size, height: size }} className="shrink-0 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
  ) : (
    <div aria-hidden className="mm-skeleton shrink-0" style={{ width: size, height: size }} />
  );
}

/** The same code as an SVG file, for a poster. */
export async function qrSvg(value: string) {
  return QRCode.toString(value, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#0a0a0a", light: "#ffffff" } });
}
