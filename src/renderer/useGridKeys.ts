import { useEffect, useEffectEvent, useRef } from "react";

export function useGridKeys(
  enabled: boolean,
  input: (action: number) => void,
  restart?: () => void,
) {
  const area = useRef<HTMLElement>(null);
  const reset = useEffectEvent(() => restart?.());
  const canReset = !!restart;
  const keyInput = useEffectEvent(input);
  useEffect(() => {
    if (!enabled && !canReset) return;
    function keydown(ev: KeyboardEvent) {
      if (
        ev.defaultPrevented ||
        (ev.target instanceof Element && ev.target.closest("dialog")) ||
        ev.altKey ||
        ev.metaKey ||
        ev.ctrlKey ||
        ev.shiftKey ||
        ev.isComposing
      )
        return;
      if (
        ev.target instanceof HTMLElement &&
        (ev.target.isContentEditable ||
          (ev.target.closest("input, textarea, select") &&
            !(ev.key === " " && ev.target.matches(".demo input[type=range]"))))
      )
        return;
      const focused = ev.target instanceof Element && ev.target.closest("[data-grid-keys]");
      if ((focused || document.querySelector("[data-grid-keys]")) !== area.current) return;
      if (canReset && ev.key === " ") {
        if (
          ev.target instanceof HTMLElement &&
          (ev.target.closest("summary, a") ||
            (ev.target.closest("button") && !ev.target.closest(".demo")))
        )
          return;
        ev.preventDefault();
        if (!ev.repeat) reset();
        return;
      }
      if (!enabled) return;
      const a = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"].indexOf(ev.key);
      if (a < 0) return;
      ev.preventDefault();
      if (!ev.repeat) keyInput(a);
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [enabled, canReset]);
  return area;
}
