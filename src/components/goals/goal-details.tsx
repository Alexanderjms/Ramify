"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import type { GoalView } from "@/lib/goal-view";
import useGoalView from "./use-goal-view";
import NewGoalModal from "./new-goal-modal";
import DeleteGoalDialog from "./delete-goal-dialog";
import {
  flattenActivities,
  colorActivity,
  mapActivities,
  validResourceUrl,
  type GoalActivity,
} from "@/lib/goal-activities";
import { useGoals } from "./goals-provider";
import GoalDiagram from "./goal-diagram";
import GoalActivitiesTable from "./goal-activities-table";
import BranchDetails from "./branch-details";
import Icon from "@/components/icon";
import PaintHover from "@/components/paint-hover";
import { TooltipButton } from "@/components/tooltip";
import { GoalDiagramSkeleton } from "./goal-loading-skeleton";
import { useLanguage } from "@/components/language-provider";
import "./goal-details.css";
import { ErrorToast } from "@/components/app-feedback";
import { gooeyToast } from "goey-toast";
import { errorMessage } from "@/lib/feedback";
import { validText } from "@/lib/input-validation";
import useLinkBranchTitle from "./use-link-branch-title";
import { pickUniqueRandomColor, useRandomGoalColor } from "./goal-colors";

export default function GoalDetails({
  id,
  initialView,
}: {
  id: string;
  initialView: GoalView;
}) {
  const {
    userId,
    goals,
    loading,
    updateActivities,
    updateGoal,
    deleteGoal,
    deleteBranch,
    syncErrors,
    retrySync,
    setFeedbackGoalId,
  } = useGoals();
  const router = useRouter();
  const editDialog = useRef<HTMLDialogElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const deleteBranchDialog = useRef<HTMLDialogElement>(null);
  const [deletingBranchId, setDeletingBranchId] = useState<string | null>(null);
  const randomGoalColor = useRandomGoalColor();
  const { t } = useLanguage();
  const goal = goals.find((goal) => goal.id === id);
  const {
    view,
    setView,
    updateScroll,
    saveError,
    retrySave,
    loadError,
    retryLoad,
    pauseSaving,
    resumeSaving,
  } = useGoalView(id, initialView);
  const collapsed = useMemo(() => new Set(view.collapsed), [view.collapsed]);
  function setCollapsed(
    value: Set<string> | ((previous: Set<string>) => Set<string>),
  ) {
    setView((previous) => ({
      ...previous,
      collapsed: [
        ...(typeof value === "function"
          ? value(new Set(previous.collapsed))
          : value),
      ],
    }));
  }
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedSource, setSelectedSource] = useState<HTMLElement | null>(
    null,
  );
  const [displayMode, setDisplayMode] = useState<"diagram" | "table">(
    "diagram",
  );
  const viewTransition = useRef<ViewTransition | null>(null);
  const detailsDialog = useRef<HTMLDialogElement>(null);

  function changeDisplayMode(
    mode: "diagram" | "table",
    event: MouseEvent<HTMLButtonElement>,
  ) {
    if (mode === displayMode) return;
    viewTransition.current?.skipTransition();
    if (
      !document.startViewTransition ||
      event.detail === 0 ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setDisplayMode(mode);
      return;
    }
    viewTransition.current = document.startViewTransition(() =>
      flushSync(() => setDisplayMode(mode)),
    );
  }
  const activities = goal?.activities ?? [];
  const all = flattenActivities(activities);
  const selected = all.find((item) => item.id === selectedId);
  const detailsOpen = Boolean(selected);
  useEffect(() => {
    setFeedbackGoalId(detailsOpen ? id : null);
    return () => setFeedbackGoalId(null);
  }, [id, detailsOpen, setFeedbackGoalId]);

  function save(
    next: GoalActivity[] | ((current: GoalActivity[]) => GoalActivity[]),
    inline = false,
  ) {
    try {
      updateActivities(id, next);
      return true;
    } catch (error) {
      if (inline) throw error;
      gooeyToast.error(t("No se pudo completar la acción"), {
        id: `diagram-edit:${id}`,
        description: t(
          errorMessage(
            error,
            "No se pudieron guardar los cambios en este navegador.",
          ),
        ),
      });
      return false;
    }
  }

  function toggle(activityId: string) {
    setCollapsed((previous) => {
      const next = new Set(previous);
      if (next.has(activityId)) next.delete(activityId);
      else next.add(activityId);
      return next;
    });
  }

  const { load: loadBranchTitle, cancel: cancelTitleRequests } =
    useLinkBranchTitle(id, userId, save);

  function addBranch(parent: string, name: string) {
    const trimmed = name.trim();
    const url = validResourceUrl(trimmed) ? trimmed : null;
    if (!trimmed || (!url && !validText(trimmed, 100))) return false;
    const parentColor =
      all.find((item) => item.id === parent)?.color ?? "#3B82F6";
    const color =
      !parent && randomGoalColor
        ? pickUniqueRandomColor(
            all.map((item) => item.color),
            parentColor,
          )
        : parentColor;
    const item: GoalActivity = {
      id: crypto.randomUUID(),
      name: url ? new URL(url).hostname.slice(0, 100) : trimmed,
      color,
      status: "pending",
      ...(url ? { resources: [{ id: crypto.randomUUID(), url }] } : {}),
    };
    if (
      !save((current) =>
        parent
          ? mapActivities(current, parent, (activity) => ({
              ...activity,
              children: [...(activity.children ?? []), item],
            }))
          : [...current, item],
      )
    )
      return false;
    setCollapsed(
      (previous) => new Set([...previous].filter((value) => value !== parent)),
    );
    if (url) void loadBranchTitle(item, url);
    return true;
  }

  function moveBranch(parent: string, activityId: string, targetId: string) {
    save((current) => {
      const siblings = parent
        ? flattenActivities(current).find((item) => item.id === parent)
            ?.children
        : current;
      if (!siblings) return current;
      const index = siblings.findIndex((item) => item.id === activityId);
      const target = siblings.findIndex((item) => item.id === targetId);
      if (index < 0 || target < 0 || target === index) return current;
      const reordered = [...siblings];
      reordered.splice(target, 0, ...reordered.splice(index, 1));
      return parent
        ? mapActivities(current, parent, (item) => ({
            ...item,
            children: reordered,
          }))
        : reordered;
    });
  }

  if (!goal && loading) return <GoalDiagramSkeleton />;
  if (!goal)
    return (
      <div className="p-8">
        <Link href="/metas" className="text-xs text-zinc-400">
          ← {t("Metas")}
        </Link>
        <h1 className="mt-6 text-xl font-semibold">
          {t("Meta no encontrada")}
        </h1>
      </div>
    );

  function handleSelect(activity: GoalActivity, source: HTMLElement) {
    setSelectedId(activity.id);
    setSelectedSource(source);
    source.setAttribute("data-details-selected", "");
    if (!detailsDialog.current?.open) detailsDialog.current?.show();
  }

  function handleDeleteBranch(activityId: string) {
    setDeletingBranchId(activityId);
    deleteBranchDialog.current?.showModal();
  }

  const handleEditGoal = () => editDialog.current?.showModal();
  const handleDeleteGoal = () => deleteDialog.current?.showModal();

  const viewToggle = (
    <div
      role="group"
      aria-label={t("Vista de metas")}
      className="flex shrink-0 items-center gap-0.5 rounded border border-zinc-800 bg-[#09090b] p-0.5"
    >
      {(["diagram", "table"] as const).map((mode) => (
        <TooltipButton
          key={mode}
          type="button"
          aria-label={t(
            mode === "diagram" ? "Vista de ramas" : "Vista de tabla",
          )}
          aria-pressed={displayMode === mode}
          onClick={(event) => changeDisplayMode(mode, event)}
          className={`paint-hover flex cursor-pointer rounded p-1.5 ${displayMode === mode ? "text-white" : "text-zinc-500"}`}
        >
          <PaintHover>
            {mode === "diagram" ? (
              <Icon name="branch" className="size-[15px]" />
            ) : (
              <i
                aria-hidden="true"
                className="bi bi-table flex size-[15px] items-center justify-center text-[13px] leading-none"
              />
            )}
          </PaintHover>
        </TooltipButton>
      ))}
    </div>
  );

  return (
    <div className="goal-detail">
      <ErrorToast
        id={`view-save:${id}`}
        message={
          saveError
            ? errorMessage(saveError, "No se pudo guardar la vista en Turso.")
            : undefined
        }
        onRetry={retrySave}
      />
      <ErrorToast
        id={`view-load:${id}`}
        message={
          loadError
            ? errorMessage(loadError, "No se pudo cargar la vista en Turso.")
            : undefined
        }
        onRetry={() => void retryLoad()}
      />
      <div className="goals-results">
        {displayMode === "diagram" ? (
          <GoalDiagram
            onDeleteBranch={handleDeleteBranch}
            onEditGoal={handleEditGoal}
            onDeleteGoal={handleDeleteGoal}
            view={view}
            onViewChange={setView}
            onScroll={updateScroll}
            onColor={(activityId, color) =>
              save((current) =>
                mapActivities(current, activityId, (item) =>
                  colorActivity(item, color),
                ),
              )
            }
            activities={activities}
            collapsed={collapsed}
            onToggle={toggle}
            onSelect={handleSelect}
            onCreate={addBranch}
            onMove={moveBranch}
            onCollapseAll={() =>
              setCollapsed(
                new Set(
                  all
                    .filter((item) => item.children?.length)
                    .map((item) => item.id),
                ),
              )
            }
            onExpandAll={() => setCollapsed(new Set())}
            viewToggle={viewToggle}
          />
        ) : (
          <GoalActivitiesTable
            activities={activities}
            collapsed={collapsed}
            onToggle={toggle}
            onSelect={handleSelect}
            onCreate={addBranch}
            onDeleteBranch={handleDeleteBranch}
            onEditGoal={handleEditGoal}
            onDeleteGoal={handleDeleteGoal}
            viewToggle={viewToggle}
          />
        )}
      </div>
      <BranchDetails
        dialogRef={detailsDialog}
        activity={selected}
        source={selectedSource}
        onClose={() => setSelectedId(null)}
        syncStatus={syncErrors[id]}
        syncPending={goal.syncPending}
        onRetrySync={retrySync}
        onUpdate={(activityId, changes) =>
          save(
            (current) =>
              mapActivities(current, activityId, (item) => {
                const patch =
                  typeof changes === "function" ? changes(item) : changes;
                const next = { ...item, ...patch };
                return patch.color ? colorActivity(next, patch.color) : next;
              }),
            true,
          )
        }
      />
      <NewGoalModal
        dialogRef={editDialog}
        initialGoal={goal}
        onCreate={(changes) => updateGoal(id, changes)}
      />
      <DeleteGoalDialog
        dialogRef={deleteDialog}
        name={goal.name}
        onDelete={async () => {
          await pauseSaving();
          try {
            await deleteGoal(id);
          } catch (error) {
            resumeSaving();
            throw error;
          }
          router.replace("/metas");
        }}
      />
      <DeleteGoalDialog
        branch
        dialogRef={deleteBranchDialog}
        name={
          all.find((activity) => activity.id === deletingBranchId)?.name ?? ""
        }
        onDelete={() => {
          if (!deletingBranchId) throw new Error("Branch not found");
          const removed = new Set(deleteBranch(id, deletingBranchId));
          cancelTitleRequests(removed);
          setCollapsed(
            (previous) =>
              new Set(
                [...previous].filter((activityId) => !removed.has(activityId)),
              ),
          );
          if (selectedId && removed.has(selectedId)) {
            detailsDialog.current?.close();
            setSelectedId(null);
            setSelectedSource(null);
          }
          setDeletingBranchId(null);
        }}
      />
    </div>
  );
}
