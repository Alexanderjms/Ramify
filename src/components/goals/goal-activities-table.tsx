"use client";

import {
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { GoalActivity } from "@/lib/goal-activities";
import { useLanguage } from "@/components/language-provider";
import { TooltipButton } from "@/components/tooltip";
import ValidatedForm from "@/components/validated-form";
import { ActivityStatus } from "./activity-status";
import BranchNameInput from "./branch-name-input";
import EmptyGoalDiagram from "./empty-goal-diagram";
import { GoalDiagramSettings } from "./goal-diagram-controls";

type TableRowItem =
  | { kind: "activity"; activity: GoalActivity; depth: number }
  | { kind: "draft"; parentId: string; depth: number };

type SortField = "status" | "priority";
type SortDirection = "asc" | "desc";
type SortState = { field: SortField; direction: SortDirection } | null;

const TABLE_SORT_STORAGE_KEY = "ramify:goal-table-sort";
const sortListeners = new Set<() => void>();
let cachedRawSort: string | null | undefined;
let cachedParsedSort: SortState = null;

function parseSortState(raw: string | null): SortState {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const { field, direction } = parsed as {
      field?: unknown;
      direction?: unknown;
    };
    if (
      (field === "status" || field === "priority") &&
      (direction === "asc" || direction === "desc")
    ) {
      return { field, direction };
    }
    return null;
  } catch {
    return null;
  }
}

function getSortSnapshot(): SortState {
  try {
    const raw = localStorage.getItem(TABLE_SORT_STORAGE_KEY);
    if (raw !== cachedRawSort) {
      cachedRawSort = raw;
      cachedParsedSort = parseSortState(raw);
    }
    return cachedParsedSort;
  } catch {
    return null;
  }
}

function getServerSortSnapshot(): SortState {
  return null;
}

function subscribeSort(listener: () => void) {
  sortListeners.add(listener);
  function onStorage(event: StorageEvent) {
    if (event.key === TABLE_SORT_STORAGE_KEY) listener();
  }
  window.addEventListener("storage", onStorage);
  return () => {
    sortListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function writeSortState(next: SortState) {
  try {
    if (next) {
      localStorage.setItem(TABLE_SORT_STORAGE_KEY, JSON.stringify(next));
    } else {
      localStorage.removeItem(TABLE_SORT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
  for (const listener of sortListeners) listener();
}

const statusRank: Record<GoalActivity["status"], number> = {
  pending: 0,
  progress: 1,
  completed: 2,
};

const priorityRank: Record<NonNullable<GoalActivity["priority"]>, number> = {
  low: 0,
  medium: 1,
  high: 2,
};

function compareActivities(
  a: GoalActivity,
  b: GoalActivity,
  sort: NonNullable<SortState>,
): number {
  const factor = sort.direction === "asc" ? 1 : -1;
  if (sort.field === "status") {
    return (statusRank[a.status] - statusRank[b.status]) * factor;
  }
  if (!a.priority && !b.priority) return 0;
  if (!a.priority) return 1;
  if (!b.priority) return -1;
  return (priorityRank[a.priority] - priorityRank[b.priority]) * factor;
}

function sortActivities(
  items: GoalActivity[],
  sort: SortState,
): GoalActivity[] {
  if (!sort) return items;
  return [...items]
    .sort((a, b) => compareActivities(a, b, sort))
    .map((item) =>
      item.children?.length
        ? { ...item, children: sortActivities(item.children, sort) }
        : item,
    );
}

const statusLabel: Record<GoalActivity["status"], string> = {
  pending: "Pendiente",
  progress: "En progreso",
  completed: "Completada",
};

const priorityLabel: Record<
  NonNullable<GoalActivity["priority"]>,
  string
> = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
};

function buildRows(
  items: GoalActivity[],
  collapsed: Set<string>,
  creating: string | null,
  depth = 0,
): TableRowItem[] {
  const rows: TableRowItem[] = [];
  for (const activity of items) {
    rows.push({ kind: "activity", activity, depth });
    const hasChildren = Boolean(activity.children?.length);
    if (hasChildren && !collapsed.has(activity.id)) {
      rows.push(
        ...buildRows(activity.children!, collapsed, creating, depth + 1),
      );
    }
    if (creating === activity.id) {
      rows.push({ kind: "draft", parentId: activity.id, depth: depth + 1 });
    }
  }
  if (depth === 0 && creating === "") {
    rows.push({ kind: "draft", parentId: "", depth: 0 });
  }
  return rows;
}

function formatTargetDate(
  targetDate: string | undefined,
  formatter: Intl.DateTimeFormat,
): string {
  if (!targetDate) return "—";
  const [year, month, day] = targetDate.split("-").map(Number);
  if (!year || !month || !day) return "—";
  return formatter.format(new Date(year, month - 1, day));
}

export default function GoalActivitiesTable({
  activities,
  collapsed,
  onToggle,
  onSelect,
  onCreate,
  onDeleteBranch,
  onEditGoal,
  onDeleteGoal,
  viewToggle,
}: {
  activities: GoalActivity[];
  collapsed: Set<string>;
  onToggle: (id: string) => void;
  onSelect: (activity: GoalActivity, source: HTMLElement) => void;
  onCreate: (parent: string, name: string) => boolean;
  onDeleteBranch: (id: string) => void;
  onEditGoal: () => void;
  onDeleteGoal: () => void;
  viewToggle?: ReactNode;
}) {
  const { t, language } = useLanguage();
  const settingsId = useId();
  const [creating, setCreating] = useState<string | null>(null);
  const sort = useSyncExternalStore(
    subscribeSort,
    getSortSnapshot,
    getServerSortSnapshot,
  );
  const createTrigger = useRef<HTMLButtonElement | null>(null);
  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(language, {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    [language],
  );
  const sortedActivities = useMemo(
    () => sortActivities(activities, sort),
    [activities, sort],
  );
  const rows = buildRows(sortedActivities, collapsed, creating);

  function toggleSort(field: SortField) {
    const next: SortState =
      !sort || sort.field !== field
        ? { field, direction: "asc" }
        : sort.direction === "asc"
          ? { field, direction: "desc" }
          : null;
    writeSortState(next);
  }

  function ariaSortFor(field: SortField) {
    if (sort?.field !== field) return "none";
    return sort.direction === "asc" ? "ascending" : "descending";
  }

  function sortIconClass(field: SortField) {
    if (sort?.field !== field) {
      return "bi bi-arrow-down-up opacity-40 transition-opacity group-hover:opacity-100";
    }
    return sort.direction === "asc"
      ? "bi bi-arrow-up text-white"
      : "bi bi-arrow-down text-white";
  }

  function closeEditor(saved = false) {
    setCreating(null);
    if (!saved) {
      requestAnimationFrame(() =>
        createTrigger.current?.focus({ preventScroll: true }),
      );
    }
  }

  return (
    <div className="relative flex h-[calc(100dvh-56px-env(safe-area-inset-top))] flex-col">
      <div className="goal-top-actions">
        {!!activities.length && (
          <div className="goal-create-action">
            <button
              type="button"
              className="goal-add-branch"
              aria-label={
                language === "en" ? "Add goal to goal" : "Añadir meta a la meta"
              }
              aria-expanded={creating === ""}
              onClick={(event) => {
                createTrigger.current = event.currentTarget;
                if (creating === "") {
                  closeEditor();
                  return;
                }
                setCreating("");
              }}
            >
              <i aria-hidden="true" className="bi bi-plus-lg" />
              <span>{t("Nueva meta")}</span>
            </button>
          </div>
        )}
        {viewToggle}
        <GoalDiagramSettings
          id={settingsId}
          onEdit={onEditGoal}
          onDelete={onDeleteGoal}
        />
      </div>

      {!activities.length && creating === null ? (
        <EmptyGoalDiagram onCreate={onCreate} />
      ) : (
        <>
          <div className="h-16 shrink-0" aria-hidden="true" />
          <div
            className="app-scrollbar relative min-h-0 flex-1 overflow-auto overscroll-contain px-4 pb-8 sm:px-6"
            role="region"
            aria-label={t("Lista de metas")}
            tabIndex={0}
          >
            <table
              className="w-full min-w-[680px] border-collapse text-left text-xs"
              aria-label={t("Metas")}
            >
              <thead className="sticky top-0 z-20 bg-black text-[11px] text-zinc-400">
                <tr>
                  <th
                    scope="col"
                    className="w-[40%] bg-black px-4 py-3 font-normal shadow-[inset_0_-1px_0_#27272a]"
                  >
                    {t("Meta")}
                  </th>
                  <th
                    scope="col"
                    aria-sort={ariaSortFor("status")}
                    className="bg-black px-4 py-3 font-normal shadow-[inset_0_-1px_0_#27272a]"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort("status")}
                      className="group inline-flex cursor-pointer items-center gap-1.5 transition-colors hover:text-white"
                    >
                      <span>{t("Estado")}</span>
                      <i aria-hidden="true" className={sortIconClass("status")} />
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={ariaSortFor("priority")}
                    className="bg-black px-4 py-3 font-normal shadow-[inset_0_-1px_0_#27272a]"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort("priority")}
                      className="group inline-flex cursor-pointer items-center gap-1.5 transition-colors hover:text-white"
                    >
                      <span>{t("Prioridad")}</span>
                      <i
                        aria-hidden="true"
                        className={sortIconClass("priority")}
                      />
                    </button>
                  </th>
                  <th
                    scope="col"
                    className="bg-black px-4 py-3 font-normal shadow-[inset_0_-1px_0_#27272a]"
                  >
                    {t("Subtareas")}
                  </th>
                  <th
                    scope="col"
                    className="whitespace-nowrap bg-black px-4 py-3 font-normal shadow-[inset_0_-1px_0_#27272a]"
                  >
                    {t("Fecha objetivo")}
                  </th>
                  <th
                    scope="col"
                    className="bg-black px-4 py-3 text-right font-normal shadow-[inset_0_-1px_0_#27272a]"
                  >
                    {t("Acciones")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  if (row.kind === "draft") {
                    return (
                      <tr
                        key={`draft:${row.parentId}`}
                        className="border-b border-zinc-800"
                      >
                        <td
                          colSpan={6}
                          className="py-3 pr-4"
                          style={{ paddingLeft: `${16 + row.depth * 24}px` }}
                        >
                          <ValidatedForm
                            className="goal-inline-create"
                            aria-label={t("Crear meta")}
                            onKeyDown={(event) => {
                              if (event.key === "Escape") {
                                event.preventDefault();
                                event.stopPropagation();
                                closeEditor();
                              }
                            }}
                            onSubmit={(event) => {
                              event.preventDefault();
                              const input = event.currentTarget.elements.namedItem(
                                "name",
                              ) as HTMLInputElement;
                              if (onCreate(row.parentId, input.value)) {
                                closeEditor(true);
                              }
                            }}
                          >
                            <BranchNameInput
                              key={row.parentId}
                              name="name"
                              aria-label={t("Nombre de la nueva meta")}
                              placeholder={t("Nombre de la meta")}
                              required
                              pattern={".*\\S.*"}
                              autoFocus
                            />
                            <button
                              type="submit"
                              aria-label={t("Guardar meta")}
                            >
                              <i aria-hidden="true" className="bi bi-check-lg" />
                            </button>
                            <button
                              type="button"
                              aria-label={t("Cancelar meta")}
                              onClick={() => closeEditor()}
                            >
                              <i aria-hidden="true" className="bi bi-x-lg" />
                            </button>
                          </ValidatedForm>
                        </td>
                      </tr>
                    );
                  }

                  const { activity, depth } = row;
                  const hasChildren = Boolean(activity.children?.length);
                  const isCollapsed = collapsed.has(activity.id);
                  const subtasksTotal = activity.subtasks?.length ?? 0;
                  const subtasksDone =
                    activity.subtasks?.filter(
                      (subtask) => subtask.status === "completed",
                    ).length ?? 0;

                  return (
                    <tr
                      key={activity.id}
                      data-activity-id={activity.id}
                      onClick={(event) => onSelect(activity, event.currentTarget)}
                      className="goal-table-row relative cursor-pointer border-b border-zinc-800"
                    >
                      <th
                        scope="row"
                        className="py-5 pr-4 font-normal"
                        style={{ paddingLeft: `${16 + depth * 24}px` }}
                      >
                        <div className="flex items-center gap-2.5">
                          {hasChildren ? (
                            <button
                              type="button"
                              className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
                              aria-label={
                                language === "en"
                                  ? `${isCollapsed ? "Expand" : "Collapse"} goal ${activity.name}`
                                  : `${isCollapsed ? "Expandir" : "Contraer"} meta ${activity.name}`
                              }
                              aria-expanded={!isCollapsed}
                              onClick={(event) => {
                                event.stopPropagation();
                                if (creating === activity.id) closeEditor();
                                onToggle(activity.id);
                              }}
                            >
                              <i
                                aria-hidden="true"
                                className={`bi bi-chevron-${isCollapsed ? "right" : "down"} text-[11px]`}
                              />
                            </button>
                          ) : (
                            <span aria-hidden="true" className="w-6 shrink-0" />
                          )}
                          <span
                            aria-hidden="true"
                            className="size-2 shrink-0 rounded-full"
                            style={{ backgroundColor: activity.color }}
                          />
                          <button
                            type="button"
                            aria-haspopup="dialog"
                            onClick={(event) => {
                              event.stopPropagation();
                              const rowElement =
                                event.currentTarget.closest("tr");
                              if (rowElement) onSelect(activity, rowElement);
                            }}
                            className="cursor-pointer text-left text-[13px] font-medium text-white transition-colors hover:text-zinc-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                          >
                            {activity.name}
                          </button>
                        </div>
                      </th>
                      <td className="whitespace-nowrap px-4 py-5">
                        <span className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                          <ActivityStatus status={activity.status} />
                          {t(statusLabel[activity.status])}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-5 text-[11px] text-zinc-400">
                        {activity.priority
                          ? t(priorityLabel[activity.priority])
                          : "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-5 text-[11px] tabular-nums text-zinc-400">
                        {subtasksTotal > 0
                          ? `${subtasksDone} / ${subtasksTotal}`
                          : "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-5 text-[11px] text-zinc-400">
                        {formatTargetDate(activity.targetDate, dateFormatter)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <TooltipButton
                            type="button"
                            aria-label={
                              language === "en"
                                ? `Add goal to ${activity.name}`
                                : `Añadir meta a ${activity.name}`
                            }
                            aria-expanded={creating === activity.id}
                            onClick={(event) => {
                              event.stopPropagation();
                              createTrigger.current = event.currentTarget;
                              if (creating === activity.id) {
                                closeEditor();
                                return;
                              }
                              setCreating(activity.id);
                              if (collapsed.has(activity.id)) {
                                onToggle(activity.id);
                              }
                            }}
                            className="flex size-7 cursor-pointer items-center justify-center rounded text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
                          >
                            <i aria-hidden="true" className="bi bi-plus-lg" />
                          </TooltipButton>
                          <TooltipButton
                            type="button"
                            aria-label={`${t("Eliminar rama")}: ${activity.name}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              setCreating(null);
                              onDeleteBranch(activity.id);
                            }}
                            className="flex size-7 cursor-pointer items-center justify-center rounded text-zinc-400 transition-colors hover:bg-red-950/60 hover:text-red-300 focus-visible:outline-2 focus-visible:outline-white"
                          >
                            <i aria-hidden="true" className="bi bi-trash3" />
                          </TooltipButton>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
