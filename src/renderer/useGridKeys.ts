import { useEffect, useEffectEvent } from "react";

export function useGridKeys(enabled: boolean, input: (action: number) => void) {
  const keyInput = useEffectEvent(input);
  useEffect(() => {
    if (!enabled) return;
    function keydown(ev: KeyboardEvent) {
      if (
        ev.defaultPrevented ||
        ev.altKey ||
        ev.metaKey ||
        ev.ctrlKey ||
        ev.shiftKey ||
        ev.isComposing
      )
        return;
      if (
        ev.target instanceof HTMLElement &&
        (ev.target.isContentEditable || ev.target.closest("input, textarea, select"))
      )
        return;
      const a = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"].indexOf(ev.key);
      if (a < 0) return;
      ev.preventDefault();
      if (!ev.repeat) keyInput(a);
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [enabled]);
}
