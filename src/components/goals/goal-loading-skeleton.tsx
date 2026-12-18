"use client";

import { useLanguage } from "@/components/language-provider";
import Skeleton from "@/components/skeleton";

export function GoalCardSkeleton() {
  return (
    <article
      aria-hidden="true"
      className="flex min-h-[228px] min-w-0 flex-col gap-[18px] rounded-[5px] border border-zinc-800 p-5"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="size-5 rounded-sm" />
        <Skeleton className="size-7 rounded" />
      </div>
      <div className="space-y-3">
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-4/5" />
      </div>
      <div className="mt-auto space-y-3">
        <div className="flex justify-between">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3 w-8" />
        </div>
        <Skeleton className="h-1 w-full rounded-sm" />
      </div>
      <div className="flex justify-between">
        <Skeleton className="h-3 w-14" />
        <Skeleton className="h-3 w-20" />
      </div>
    </article>
  );
}

export function GoalTableSkeleton() {
  const { t } = useLanguage();
  return (
    <div
      role="status"
      aria-label={t("Cargando metas…")}
      aria-busy="true"
      className="app-scrollbar w-full overflow-x-auto"
    >
      <span className="sr-only">{t("Cargando metas…")}</span>
      <div aria-hidden="true" className="min-w-[760px] text-left text-xs">
        <div className="grid grid-cols-[48%_1fr_1fr_1fr_1fr_2.5rem] gap-4 border-b border-zinc-800 px-4 pb-3">
          {["w-12", "w-12", "w-14", "w-10", "w-20", "w-4"].map(
            (width, index) => (
              <Skeleton key={index} className={`h-3 ${width}`} />
            ),
          )}
        </div>
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="grid grid-cols-[48%_1fr_1fr_1fr_1fr_2.5rem] items-center gap-4 border-b border-zinc-800 px-4 py-5"
          >
            <div className="flex items-center gap-3">
              <Skeleton className="size-5 shrink-0" />
              <div className="w-full space-y-2">
                <Skeleton className="h-3 w-2/5" />
                <Skeleton className="h-3 w-4/5" />
              </div>
            </div>
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-3 w-10" />
            <Skeleton className="h-3 w-20" />
            <Skeleton className="size-4" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function GoalSidebarSkeleton() {
  const { t } = useLanguage();
  return (
    <div
      role="status"
      aria-label={t("Cargando metas…")}
      className="space-y-3 px-2 py-2"
    >
      <span className="sr-only">{t("Cargando metas…")}</span>
      {[0, 1, 2].map((item) => (
        <Skeleton key={item} className="h-7 w-full rounded" />
      ))}
    </div>
  );
}

const DIAGRAM_ROWS = [
  { y: 136, width: "w-28" },
  { y: 204, width: "w-36" },
  { y: 272, width: "w-44" },
  { y: 340, width: "w-40" },
  { y: 408, width: "w-32" },
];

export function GoalDiagramSkeleton() {
  const { t } = useLanguage();
  const trunkEnd = DIAGRAM_ROWS[DIAGRAM_ROWS.length - 1].y - 48;

  return (
    <div
      role="status"
      aria-label={t("Cargando meta…")}
      aria-busy="true"
      className="goal-detail min-w-0"
    >
      <span className="sr-only">{t("Cargando meta…")}</span>
      <div className="goal-canvas-wrapper relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[52px] top-4 z-10 sm:right-16"
        >
          <Skeleton className="h-8 w-24 rounded border border-zinc-800" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-4 z-10 sm:right-6"
        >
          <Skeleton className="size-8 rounded" />
        </div>
        <div
          aria-hidden="true"
          className="goal-canvas app-scrollbar relative h-[calc(100dvh-56px-env(safe-area-inset-top))] min-h-[min(70svh,560px)] overflow-hidden"
        >
          <svg
            width="240"
            height="460"
            className="pointer-events-none absolute inset-0"
            fill="none"
            strokeLinecap="round"
          >
            <path
              d={`M104 -12 C104 32,66 40,66 88 V${trunkEnd}`}
              className="stroke-zinc-800"
              strokeWidth="5"
            />
            {DIAGRAM_ROWS.map(({ y }) => (
              <path
                key={y}
                d={`M66 ${y - 48} C66 ${y - 24},160 ${y - 24},160 ${y}`}
                className="stroke-zinc-800"
                strokeWidth="5"
              />
            ))}
          </svg>
          {DIAGRAM_ROWS.map(({ y, width }) => (
            <div
              key={y}
              className="absolute left-[151px] flex h-[30px] items-center gap-4"
              style={{ top: `${y - 15}px` }}
            >
              <Skeleton className="size-[18px] shrink-0 rounded-full" />
              <Skeleton className={`h-4 rounded ${width}`} />
            </div>
          ))}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-1 rounded-[5px] border border-zinc-800 bg-black p-[5px] sm:bottom-5 sm:right-6"
        >
          {["w-7", "w-12", "w-7", "w-7", "w-7", "w-7", "w-7"].map(
            (width, index) => (
              <Skeleton key={index} className={`h-7 rounded-[3px] ${width}`} />
            ),
          )}
        </div>
      </div>
    </div>
  );
}
