import { useLayoutEffect, type RefObject } from "react";

/**
 * Makes an overlay truly modal: everything else in <body> goes inert while it's
 * open (no Tab, clicks or screen reader access behind it), and focus goes back
 * to wherever it was when the overlay closes.
 */
export function useModal(rootRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const prev = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Leave alone anything that was already inert, so closing never un-inerts it.
    const others = Array.from(document.body.children).filter((n) => n !== root && !n.contains(root) && !n.hasAttribute("inert"));
    others.forEach((n) => n.setAttribute("inert", ""));
    return () => {
      others.forEach((n) => n.removeAttribute("inert"));
      if (prev && prev !== document.body && prev.isConnected) prev.focus({ preventScroll: true });
    };
  }, [rootRef]);
}
