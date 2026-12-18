"use client";

import { useId, useRef, useState } from "react";
import { goalColors } from "./goal-colors";
import { useLanguage } from "@/components/language-provider";
import { TooltipButton } from "@/components/tooltip";
import "./branch-color-picker.css";

const BRANCH_COLORS_PER_PAGE = 18;
const TOTAL_PAGES = Math.ceil(goalColors.length / BRANCH_COLORS_PER_PAGE);

function isLightColor(hex: string) {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 >= 150;
}

function pageForColor(color: string) {
  const index = goalColors.findIndex(
    ([, value]) => value.toUpperCase() === color.toUpperCase(),
  );
  return index >= 0 ? Math.floor(index / BRANCH_COLORS_PER_PAGE) : 0;
}

export default function BranchColorPicker({
  name,
  color,
  onChange,
}: {
  name: string;
  color: string;
  onChange: (color: string) => void;
}) {
  const id = useId();
  const { t, language } = useLanguage();
  const anchor = `--color-${id.replace(/[^a-z0-9]/gi, "")}`;
  const popup = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [page, setPage] = useState(() => pageForColor(color));
  const pageColors = goalColors.slice(
    page * BRANCH_COLORS_PER_PAGE,
    (page + 1) * BRANCH_COLORS_PER_PAGE,
  );

  return (
    <>
      <TooltipButton
        ref={trigger}
        type="button"
        className="branch-color-trigger"
        aria-label={`${language === "en" ? "Change color of" : "Cambiar color de"} ${name}`}
        title={t("Cambiar color")}
        popoverTarget={id}
        style={{ anchorName: anchor }}
      >
        <span style={{ background: color }} />
      </TooltipButton>
      <div
        ref={popup}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={`${language === "en" ? "Color of" : "Color de"} ${name}`}
        className="branch-color-popover"
        style={{ positionAnchor: anchor }}
        onToggle={(event) => {
          if (event.newState === "open") {
            setPage(pageForColor(color));
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            popup.current?.hidePopover();
            trigger.current?.focus();
          }
        }}
      >
        <div className="branch-color-header">
          <h3>{t("Color de la meta")}</h3>
          <div className="branch-color-pagination">
            <TooltipButton
              type="button"
              aria-label={t("Colores anteriores")}
              disabled={page === 0}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
            >
              <i aria-hidden="true" className="bi bi-chevron-left" />
            </TooltipButton>
            <span aria-live="polite" className="tabular-nums">
              {page + 1}/{TOTAL_PAGES}
            </span>
            <TooltipButton
              type="button"
              aria-label={t("Colores siguientes")}
              disabled={page >= TOTAL_PAGES - 1}
              onClick={() =>
                setPage((current) => Math.min(TOTAL_PAGES - 1, current + 1))
              }
            >
              <i aria-hidden="true" className="bi bi-chevron-right" />
            </TooltipButton>
          </div>
        </div>
        <div className="branch-color-swatches">
          {pageColors.map(([label, value]) => {
            const selected = color.toUpperCase() === value.toUpperCase();
            return (
              <TooltipButton
                type="button"
                key={value}
                title={t(label)}
                aria-label={t(label)}
                aria-pressed={selected}
                onClick={() => {
                  onChange(value);
                  popup.current?.hidePopover();
                  trigger.current?.focus({ preventScroll: true });
                }}
              >
                <span
                  style={{
                    background: value,
                    color: isLightColor(value) ? "#09090b" : "#ffffff",
                  }}
                >
                  {selected && (
                    <i aria-hidden="true" className="bi bi-check-lg" />
                  )}
                </span>
              </TooltipButton>
            );
          })}
        </div>
        <label className="branch-custom-color">
          <span>{t("Color personalizado")}</span>
          <input
            type="color"
            aria-label={t("Color personalizado")}
            value={color}
            onChange={(event) =>
              onChange(event.currentTarget.value.toUpperCase())
            }
          />
        </label>
      </div>
    </>
  );
}
