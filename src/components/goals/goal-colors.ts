import { useSyncExternalStore } from "react";

export const GOAL_COLORS_PER_PAGE = 9;

export const goalColors = [
  ["Blanco", "#FFFFFF"],
  ["Azul", "#3B82F6"],
  ["Violeta", "#A78BFA"],
  ["Verde", "#22C55E"],
  ["Naranja", "#F59E0B"],
  ["Gris", "#94A3B8"],
  ["Rosa", "#EC4899"],
  ["Rojo", "#EF4444"],
  ["Cian", "#06B6D4"],
  ["Amarillo", "#FACC15"],
  ["Coral", "#FB7185"],
  ["Turquesa", "#2DD4BF"],
  ["Lavanda", "#C4B5FD"],
  ["Lima", "#A3E635"],
  ["Azul cielo", "#38BDF8"],
  ["Fucsia", "#D946EF"],
  ["Esmeralda", "#10B981"],
  ["Índigo", "#6366F1"],
  ["Mandarina", "#F97316"],
  ["Plata", "#CBD5E1"],
  ["Rojo claro", "#FCA5A5"],
  ["Azul claro", "#93C5FD"],
  ["Verde claro", "#86EFAC"],
  ["Rosa claro", "#F9A8D4"],
  ["Melocotón", "#FDBA74"],
  ["Menta", "#99F6E4"],
  ["Lila", "#D8B4FE"],
  ["Amarillo claro", "#FDE68A"],
  ["Cian claro", "#A5F3FC"],
  ["Marfil", "#FEF3C7"],
  ["Granate", "#BE123C"],
  ["Azul oscuro", "#1D4ED8"],
  ["Verde oscuro", "#15803D"],
  ["Morado", "#9333EA"],
  ["Ámbar oscuro", "#B45309"],
  ["Petróleo", "#0F766E"],
  ["Rosa oscuro", "#BE185D"],
  ["Pizarra", "#64748B"],
  ["Grafito", "#52525B"],
  ["Cobre", "#C2410C"],
  ["Salmón", "#FDA4AF"],
  ["Frambuesa", "#DB2777"],
  ["Berenjena", "#7E22CE"],
  ["Azul real", "#2563EB"],
  ["Celeste suave", "#7DD3FC"],
  ["Aguamarina", "#5EEAD4"],
  ["Jade", "#34D399"],
  ["Pistacho", "#BEF264"],
  ["Oro", "#EAB308"],
  ["Arena", "#D6C3A5"],
  ["Terracota", "#EA580C"],
  ["Chocolate", "#92400E"],
  ["Malva", "#E879F9"],
  ["Acero", "#475569"],
  ["Carmesí", "#DC2626"],
  ["Rubí", "#E11D48"],
  ["Orquídea", "#C084FC"],
  ["Amatista", "#7C3AED"],
  ["Cobalto", "#1E40AF"],
  ["Zafiro", "#0284C7"],
  ["Turquesa oscuro", "#0891B2"],
  ["Menta fresca", "#6EE7B7"],
  ["Verde bosque", "#166534"],
  ["Oliva", "#65A30D"],
  ["Mostaza", "#CA8A04"],
  ["Vainilla", "#FEF08A"],
  ["Durazno", "#FED7AA"],
  ["Magenta", "#C026D3"],
  ["Bronce", "#A16207"],
  ["Perla", "#E2E8F0"],
  ["Carbón", "#27272A"],
  ["Noche", "#312E81"],
];

const RANDOM_COLOR_KEY = "ramify:goal-random-color";
const randomColorListeners = new Set<() => void>();

function getRandomColorSnapshot(): boolean {
  try {
    return localStorage.getItem(RANDOM_COLOR_KEY) === "true";
  } catch {
    return false;
  }
}

function getServerRandomColorSnapshot(): boolean {
  return false;
}

function subscribeRandomColor(listener: () => void) {
  randomColorListeners.add(listener);
  function onStorage(event: StorageEvent) {
    if (event.key === RANDOM_COLOR_KEY) listener();
  }
  window.addEventListener("storage", onStorage);
  return () => {
    randomColorListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useRandomGoalColor(): boolean {
  return useSyncExternalStore(
    subscribeRandomColor,
    getRandomColorSnapshot,
    getServerRandomColorSnapshot,
  );
}

export function toggleRandomGoalColor() {
  const next = !getRandomColorSnapshot();
  try {
    if (next) localStorage.setItem(RANDOM_COLOR_KEY, "true");
    else localStorage.removeItem(RANDOM_COLOR_KEY);
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
  for (const listener of randomColorListeners) listener();
}

export function pickUniqueRandomColor(
  usedColors: string[],
  excludeColor?: string,
): string {
  const counts = new Map<string, number>();
  for (const raw of usedColors) {
    const normalized = raw.toUpperCase();
    counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
  }
  const excluded = excludeColor?.toUpperCase();
  const unused = goalColors.filter(([, value]) => {
    const upper = value.toUpperCase();
    return !counts.has(upper) && upper !== excluded;
  });
  if (unused.length) {
    return unused[Math.floor(Math.random() * unused.length)][1];
  }

  let minCount = Infinity;
  for (const [, value] of goalColors) {
    const count = counts.get(value.toUpperCase()) ?? 0;
    if (count < minCount) minCount = count;
  }
  const leastUsed = goalColors.filter(([, value]) => {
    const upper = value.toUpperCase();
    return (counts.get(upper) ?? 0) === minCount && upper !== excluded;
  });
  const pool = leastUsed.length
    ? leastUsed
    : goalColors.filter(
        ([, value]) => (counts.get(value.toUpperCase()) ?? 0) === minCount,
      );
  return pool[Math.floor(Math.random() * pool.length)][1];
}
