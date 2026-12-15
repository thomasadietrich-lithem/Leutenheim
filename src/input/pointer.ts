const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

/** Au-delà de ce déplacement du doigt (en pixels), ce n'est plus un simple toucher. */
const TAP_SLOP = 12;
/** Un doigt resté posé sans bouger pendant ce temps (en ms) est un appui long. */
const LONG_PRESS_MS = 400;

export interface InputHandlers {
  /** Toucher/clic sur un point du canvas. */
  onTap(px: number, py: number): void;
  /** Flèches du clavier (pour tester sur ordinateur). */
  onMove(dx: number, dy: number): void;
  /** Glisser un doigt (ou la souris, bouton enfoncé) : déplacer la vue, en pixels. */
  onPan(dx: number, dy: number): void;
  /** Zoom : facteur > 1 pour agrandir, < 1 pour réduire (molette ou pincement à deux doigts). */
  onZoom(factor: number): void;
  /** Appui long sur un point du canvas. Renvoie vrai s'il a servi à quelque chose (le toucher est alors ignoré). */
  onLongPress(px: number, py: number): boolean;
}

export function bindInput(canvas: HTMLCanvasElement, handlers: InputHandlers): void {
  const pointers = new Map<number, { x: number; y: number }>();
  /** Position dans le canevas, en tenant compte de l'agrandissement du zoom fluide (transformation CSS). */
  const local = (x: number, y: number) => {
    const rect = canvas.getBoundingClientRect();
    const kx = rect.width > 0 ? canvas.clientWidth / rect.width : 1;
    const ky = rect.height > 0 ? canvas.clientHeight / rect.height : 1;
    return { x: (x - rect.left) * kx, y: (y - rect.top) * ky };
  };
  let downAt = { x: 0, y: 0 };
  let lastAt = { x: 0, y: 0 };
  let isGesture = false; // vrai dès qu'un deuxième doigt se pose ou que le doigt glisse
  let pinchDistance = 0;

  let pinchCenter = { x: 0, y: 0 };
  let pressTimer: ReturnType<typeof setTimeout> | undefined;
  const cancelPress = (): void => {
    if (pressTimer !== undefined) clearTimeout(pressTimer);
    pressTimer = undefined;
  };

  const distance = (): number => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const center = (): { x: number; y: number } => {
    const [a, b] = [...pointers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };

  canvas.addEventListener("pointerdown", (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* sans gravité */
    }
    if (pointers.size === 1) {
      isGesture = false;
      downAt = { x: e.clientX, y: e.clientY };
      lastAt = { x: e.clientX, y: e.clientY };
      cancelPress();
      pressTimer = setTimeout(() => {
        pressTimer = undefined;
        if (pointers.size !== 1 || isGesture) return;
        const at = local(downAt.x, downAt.y);
        if (handlers.onLongPress(at.x, at.y)) isGesture = true;
      }, LONG_PRESS_MS);
    } else if (pointers.size === 2) {
      cancelPress();
      isGesture = true;
      pinchDistance = distance();
      pinchCenter = center();
    }
    e.preventDefault();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const d = distance();
      if (pinchDistance > 0 && d > 0) handlers.onZoom(d / pinchDistance);
      pinchDistance = d;
      // Les deux doigts qui glissent ensemble déplacent aussi la vue, en suivant leur milieu.
      const c = center();
      handlers.onPan(c.x - pinchCenter.x, c.y - pinchCenter.y);
      pinchCenter = c;
    } else if (pointers.size === 1) {
      if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > TAP_SLOP) {
        isGesture = true;
        cancelPress();
      }
      if (isGesture) handlers.onPan(e.clientX - lastAt.x, e.clientY - lastAt.y);
      lastAt = { x: e.clientX, y: e.clientY };
    }
  });

  const release = (e: PointerEvent, cancelled: boolean) => {
    if (!pointers.delete(e.pointerId)) return;
    cancelPress();
    pinchDistance = 0;
    if (pointers.size === 1) {
      // Il reste un doigt après un pincement : on repart de SA position, sinon la vue sauterait
      // de tout l'écart avec l'endroit où le premier doigt s'était posé.
      const [rest] = [...pointers.values()];
      lastAt = { x: rest.x, y: rest.y };
      downAt = { x: rest.x, y: rest.y };
    } else if (pointers.size === 2) {
      pinchDistance = distance();
      pinchCenter = center();
    }
    if (!cancelled && !isGesture && pointers.size === 0) {
      const at = local(e.clientX, e.clientY);
      handlers.onTap(at.x, at.y);
    }
  };
  canvas.addEventListener("pointerup", (e) => release(e, false));
  canvas.addEventListener("pointercancel", (e) => release(e, true));

  canvas.addEventListener(
    "wheel",
    (e) => {
      handlers.onZoom(e.deltaY < 0 ? 1.1 : 1 / 1.1);
      e.preventDefault();
    },
    { passive: false },
  );

  window.addEventListener("keydown", (e) => {
    const dir = KEYS[e.key];
    if (!dir) return;
    handlers.onMove(dir[0], dir[1]);
    e.preventDefault();
  });
}
