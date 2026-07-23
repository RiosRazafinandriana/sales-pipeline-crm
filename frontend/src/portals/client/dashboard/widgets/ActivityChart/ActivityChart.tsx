import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ListFilter,
  Maximize2,
  X,
} from "lucide-react";
import { useProject } from "@/app/providers/useProject";
import { useAutomationLogs } from "@/entities/automation/api/automation.queries";
import type {
  AutomationSeries,
  RangeValue,
} from "@/entities/automation/model/automation.types";
import styles from "./ActivityChart.module.css";

const RANGE_OPTIONS: { value: RangeValue; label: string }[] = [
  { value: "today", label: "Aujourd'hui" },
  { value: "this_week", label: "Cette semaine" },
  { value: "7_days", label: "7 derniers jours" },
];

const PALETTE = [
  "var(--brand-green-light)",
  "var(--status-progress)",
  "var(--status-warning)",
  "var(--status-success)",
  "var(--status-danger)",
  "var(--status-todo)",
  "var(--status-priority)",
  "var(--status-new)",
];

type ColoredSeries = AutomationSeries & { color: string };
type ControlSurface = "panel" | "modal";
type MenuName = "range" | "automation";
type OpenMenu = { surface: ControlSurface; menu: MenuName } | null;
const chartLayout = {
  width: 620,
  height: 260, // Réduit de 300 à 260 pour éliminer le vide vertical inutile
  left: 36,
  right: 16,
  top: 16, // Réduit pour remonter le haut du graph
  bottom: 36, // Réduit pour descendre l'axe des dates
};

function formatDateLabel(isoDate: string) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

function getNiceMax(rawMax: number): number {
  if (rawMax <= 0) return 5;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const residual = rawMax / magnitude;

  let niceResidual = 10;
  if (residual <= 1) niceResidual = 1;
  else if (residual <= 2) niceResidual = 2;
  else if (residual <= 5) niceResidual = 5;

  return niceResidual * magnitude;
}

function getPoint(
  value: number,
  index: number,
  labelsCount: number,
  maxValue: number,
) {
  const innerWidth = chartLayout.width - chartLayout.left - chartLayout.right;
  const innerHeight = chartLayout.height - chartLayout.top - chartLayout.bottom;

  const x =
    labelsCount <= 1
      ? chartLayout.left + innerWidth / 2
      : chartLayout.left + (innerWidth / (labelsCount - 1)) * index;

  const y = chartLayout.top + innerHeight - (value / maxValue) * innerHeight;

  return { x, y };
}

function getPath(values: number[], labelsCount: number, maxValue: number) {
  return values
    .map((value, index) => {
      const { x, y } = getPoint(value, index, labelsCount, maxValue);
      return `${index === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function getAreaPath(values: number[], labelsCount: number, maxValue: number) {
  if (values.length === 0) return "";

  const path = getPath(values, labelsCount, maxValue);
  const lastIndex = values.length - 1;
  const firstPoint = getPoint(0, 0, labelsCount, maxValue);
  const lastPoint = getPoint(0, lastIndex, labelsCount, maxValue);
  const bottomY = chartLayout.height - chartLayout.bottom;

  return `${path} L ${lastPoint.x.toFixed(1)} ${bottomY} L ${firstPoint.x.toFixed(1)} ${bottomY} Z`;
}

type ChartProps = {
  labels: string[];
  series: ColoredSeries[];
  large?: boolean;
};

function Chart({ labels, series, large = false }: ChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const maxValue = useMemo(() => {
    const rawMax = series.reduce(
      (acc, item) => Math.max(acc, ...item.data, 0),
      0,
    );
    return getNiceMax(rawMax);
  }, [series]);

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((fraction) =>
    Math.round(maxValue * fraction),
  );

  const activePoint =
    activeIndex === null
      ? null
      : getPoint(0, activeIndex, labels.length, maxValue);
  const tooltipLeft = activePoint
    ? (activePoint.x / chartLayout.width) * 100
    : 50;

  return (
    <div
      className={`${styles.chartArea} ${large ? styles.chartAreaLarge : ""}`}
      onMouseLeave={() => setActiveIndex(null)}
    >
      <svg
        className={`${styles.chart} ${large ? styles.chartLarge : ""}`}
        viewBox={`0 0 ${chartLayout.width} ${chartLayout.height}`}
        role="img"
        aria-label="Courbe du nombre d'exécutions par automatisation"
      >
        <defs>
          {series.map((item, idx) => (
            <linearGradient
              key={`grad-${idx}`}
              id={`area-grad-${idx}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={item.color} stopOpacity="0.25" />
              <stop offset="100%" stopColor={item.color} stopOpacity="0.0" />
            </linearGradient>
          ))}
        </defs>

        {/* Lignes de grille horizondales */}
        {ticks.map((tick, index) => {
          const y = getPoint(tick, 0, labels.length, maxValue).y;
          return (
            <g key={`${tick}-${index}`}>
              <text x="12" y={y + 3}>
                {tick}
              </text>
              <line
                x1={chartLayout.left}
                x2={chartLayout.width - chartLayout.right}
                y1={y}
                y2={y}
              />
            </g>
          );
        })}

        {/* Labels des dates */}
        {labels.map((label, index) => {
          const { x } = getPoint(0, index, labels.length, maxValue);
          return (
            <text
              key={label}
              className={styles.axisLabel}
              x={x}
              y={chartLayout.height - 14}
            >
              {formatDateLabel(label)}
            </text>
          );
        })}

        {/* Ligne verticale au survol */}
        {activePoint && (
          <line
            className={styles.activeGuide}
            x1={activePoint.x}
            x2={activePoint.x}
            y1={chartLayout.top}
            y2={chartLayout.height - chartLayout.bottom}
          />
        )}

        {/* Arrière-plans de gradients (Area Fills) et Courbes */}
        {series.map((item, idx) => (
          <g key={item.scenarioName}>
            <path
              className={styles.areaFill}
              d={getAreaPath(item.data, labels.length, maxValue)}
              fill={`url(#area-grad-${idx})`}
            />
            <path
              className={styles.line}
              d={getPath(item.data, labels.length, maxValue)}
              stroke={item.color}
            />
            {item.data.map((value, index) => {
              const { x, y } = getPoint(value, index, labels.length, maxValue);
              return (
                <circle
                  key={`${item.scenarioName}-${index}`}
                  className={styles.dot}
                  cx={x}
                  cy={y}
                  r="2.5"
                  fill={item.color}
                />
              );
            })}
          </g>
        ))}

        {/* Points actifs au survol */}
        {activeIndex !== null &&
          series.map((item) => {
            const { x, y } = getPoint(
              item.data[activeIndex] ?? 0,
              activeIndex,
              labels.length,
              maxValue,
            );
            return (
              <circle
                key={`${item.scenarioName}-active`}
                className={styles.activeDot}
                cx={x}
                cy={y}
                r="4.5"
                fill={item.color}
                style={{ color: item.color }}
              />
            );
          })}

        {/* Zones interactives de survol */}
        {labels.map((label, index) => {
          const current = getPoint(0, index, labels.length, maxValue).x;
          const previous =
            index === 0
              ? chartLayout.left
              : (getPoint(0, index - 1, labels.length, maxValue).x + current) /
                2;
          const next =
            index === labels.length - 1
              ? chartLayout.width - chartLayout.right
              : (current + getPoint(0, index + 1, labels.length, maxValue).x) /
                2;

          return (
            <rect
              key={`${label}-hover`}
              className={styles.hoverZone}
              x={previous}
              y={chartLayout.top}
              width={Math.max(next - previous, 1)}
              height={chartLayout.height - chartLayout.top - chartLayout.bottom}
              tabIndex={0}
              onMouseEnter={() => setActiveIndex(index)}
              onFocus={() => setActiveIndex(index)}
              onBlur={() => setActiveIndex(null)}
            />
          );
        })}
      </svg>

      {/* Tooltip */}
      {activeIndex !== null && labels[activeIndex] && (
        <div
          className={styles.tooltip}
          style={{
            left: `clamp(110px, ${tooltipLeft}%, calc(100% - 110px))`,
          }}
        >
          <strong>{formatDateLabel(labels[activeIndex])}</strong>
          <div className={styles.tooltipRows}>
            {series.map((item) => (
              <div className={styles.tooltipRow} key={item.scenarioName}>
                <span style={{ backgroundColor: item.color }} />
                <p>{item.scenarioName}</p>
                <b>{item.data[activeIndex] ?? 0}</b>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ActivityChart() {
  const { currentProject } = useProject();
  const [range, setRange] = useState<RangeValue>("7_days");
  const [selectedScenarios, setSelectedScenarios] =
    useState<Set<string> | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const panelControlsRef = useRef<HTMLDivElement>(null);
  const modalControlsRef = useRef<HTMLDivElement>(null);

  const {
    data: automationData,
    isLoading,
    error,
  } = useAutomationLogs(currentProject?.id, range);

  useEffect(() => {
    if (!openMenu) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;
      const activeRef =
        openMenu?.surface === "modal"
          ? modalControlsRef.current
          : panelControlsRef.current;

      if (activeRef?.contains(target)) return;
      setOpenMenu(null);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [openMenu]);

  useEffect(() => {
    if (!isExpanded && !openMenu) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (openMenu) {
        setOpenMenu(null);
        return;
      }
      setIsExpanded(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isExpanded, openMenu]);

  const coloredSeries: ColoredSeries[] = useMemo(() => {
    if (!automationData) return [];
    return automationData.series.map((item, index) => ({
      ...item,
      color: PALETTE[index % PALETTE.length],
    }));
  }, [automationData]);

  const visibleSeries = useMemo(
    () =>
      coloredSeries.filter(
        (item) =>
          selectedScenarios === null ||
          selectedScenarios.has(item.scenarioName),
      ),
    [coloredSeries, selectedScenarios],
  );

  const labels = automationData?.labels ?? [];
  const selectedCount = visibleSeries.length;
  const totalCount = coloredSeries.length;
  const currentRangeLabel =
    RANGE_OPTIONS.find((option) => option.value === range)?.label ?? "Période";

  const automationButtonLabel =
    totalCount === 0
      ? "0"
      : selectedCount === totalCount
        ? "Toutes"
        : `${selectedCount}/${totalCount}`;

  function toggleScenario(scenarioName: string) {
    setSelectedScenarios((previous) => {
      const next =
        previous === null
          ? new Set(coloredSeries.map((item) => item.scenarioName))
          : new Set(previous);
      if (next.has(scenarioName)) {
        next.delete(scenarioName);
      } else {
        next.add(scenarioName);
      }
      return next;
    });
  }

  function selectAllScenarios() {
    setSelectedScenarios(
      new Set(coloredSeries.map((item) => item.scenarioName)),
    );
  }

  function clearScenarios() {
    setSelectedScenarios(new Set());
  }

  function isMenuOpen(surface: ControlSurface, menu: MenuName) {
    return openMenu?.surface === surface && openMenu.menu === menu;
  }

  function toggleMenu(surface: ControlSurface, menu: MenuName) {
    setOpenMenu((current) =>
      current?.surface === surface && current.menu === menu
        ? null
        : { surface, menu },
    );
  }

  function renderControls(surface: ControlSurface, showExpand = false) {
    const rangeOpen = isMenuOpen(surface, "range");
    const automationOpen = isMenuOpen(surface, "automation");
    const ref = surface === "modal" ? modalControlsRef : panelControlsRef;

    return (
      <div className={styles.headerActions} ref={ref}>
        <div className={styles.filterGroup}>
          <button
            type="button"
            className={`${styles.filterButton} ${
              rangeOpen ? styles.filterButtonActive : ""
            }`}
            onClick={() => toggleMenu(surface, "range")}
            aria-expanded={rangeOpen}
            aria-controls={`${surface}-range-menu`}
            title="Filtrer par date"
          >
            <CalendarDays size={14} strokeWidth={1.8} />
            <span>{currentRangeLabel}</span>
            <ChevronDown size={13} style={{ opacity: 0.6 }} />
          </button>

          {rangeOpen && (
            <div
              id={`${surface}-range-menu`}
              className={`${styles.popover} ${styles.rangePopover}`}
              role="menu"
            >
              {RANGE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={range === option.value}
                  className={`${styles.menuOption} ${
                    range === option.value ? styles.menuOptionActive : ""
                  }`}
                  onClick={() => {
                    setRange(option.value);
                    setOpenMenu(null);
                  }}
                >
                  <span>{option.label}</span>
                  {range === option.value && <Check size={14} />}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={styles.filterGroup}>
          <button
            type="button"
            className={`${styles.filterButton} ${
              automationOpen ? styles.filterButtonActive : ""
            }`}
            onClick={() => toggleMenu(surface, "automation")}
            aria-expanded={automationOpen}
            aria-controls={`${surface}-automation-menu`}
            title="Filtrer les automatisations"
          >
            <ListFilter size={14} strokeWidth={1.8} />
            <span>Automatisations</span>
            <b>{automationButtonLabel}</b>
          </button>

          {automationOpen && (
            <div
              id={`${surface}-automation-menu`}
              className={`${styles.popover} ${styles.automationPopover}`}
              role="menu"
            >
              <div className={styles.popoverHeader}>
                <span>Automatisations</span>
                <strong>
                  {selectedCount}/{totalCount}
                </strong>
              </div>

              <div className={styles.quickActions}>
                <button type="button" onClick={selectAllScenarios}>
                  Tout
                </button>
                <button type="button" onClick={clearScenarios}>
                  Aucun
                </button>
              </div>

              <div className={styles.scenarioList}>
                {coloredSeries.length === 0 && (
                  <p className={styles.emptyText}>Aucune donnée</p>
                )}

                {coloredSeries.map((item) => {
                  const checked =
                    selectedScenarios === null ||
                    selectedScenarios.has(item.scenarioName);

                  return (
                    <label
                      key={item.scenarioName}
                      className={styles.scenarioOption}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleScenario(item.scenarioName)}
                      />
                      <span
                        className={`${styles.checkBox} ${
                          checked ? styles.checkBoxActive : ""
                        }`}
                      >
                        {checked && <Check size={11} strokeWidth={2.5} />}
                      </span>
                      <span
                        className={styles.scenarioSwatch}
                        style={{ backgroundColor: item.color }}
                      />
                      <span className={styles.scenarioName}>
                        {item.scenarioName}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {showExpand && (
          <button
            type="button"
            className={styles.expandButton}
            onClick={() => {
              setOpenMenu(null);
              setIsExpanded(true);
            }}
            aria-label="Agrandir le graphique"
            title="Agrandir"
          >
            <Maximize2 size={14} strokeWidth={1.8} />
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <section className={styles.panel}>
        <header className={styles.header}>
          <h2>Activité récente des automatisations</h2>
          {renderControls("panel", true)}
        </header>

        {isLoading && <p className={styles.statusText}>Chargement...</p>}
        {!isLoading && error && (
          <p className={styles.statusText}>
            Impossible de charger l'activité des automatisations.
          </p>
        )}
        {!isLoading && !error && visibleSeries.length === 0 && (
          <p className={styles.statusText}>
            Aucune automatisation sélectionnée à afficher.
          </p>
        )}

        {!isLoading && !error && visibleSeries.length > 0 && (
          <Chart labels={labels} series={visibleSeries} />
        )}
      </section>

      {isExpanded && (
        <div
          className={styles.modalOverlay}
          onClick={() => {
            setOpenMenu(null);
            setIsExpanded(false);
          }}
        >
          <div
            className={styles.modalPanel}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="activity-modal-title"
          >
            <header className={styles.modalHeader}>
              <h2 id="activity-modal-title">
                Activité récente des automatisations
              </h2>
              <button
                type="button"
                className={styles.closeButton}
                onClick={() => {
                  setOpenMenu(null);
                  setIsExpanded(false);
                }}
                aria-label="Fermer"
                title="Fermer"
              >
                <X size={16} strokeWidth={2} />
              </button>
            </header>

            {renderControls("modal")}

            {isLoading && <p className={styles.statusText}>Chargement...</p>}
            {!isLoading && error && (
              <p className={styles.statusText}>
                Impossible de charger l'activité des automatisations.
              </p>
            )}
            {!isLoading && !error && visibleSeries.length === 0 && (
              <p className={styles.statusText}>
                Aucune automatisation sélectionnée à afficher.
              </p>
            )}
            {!isLoading && !error && visibleSeries.length > 0 && (
              <Chart labels={labels} series={visibleSeries} large />
            )}
          </div>
        </div>
      )}
    </>
  );
}
