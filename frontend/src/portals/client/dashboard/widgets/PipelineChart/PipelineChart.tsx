import { useMemo } from "react";
import { useProject } from "@/app/providers/useProject";
import { usePipeline } from "./pipeline.queries";
import type { PipelineData } from "./pipeline.types";
import styles from "./PipelineChart.module.css";

const EMPTY_DONUT_COLOR = "var(--border-default)";

type PipelineItem = {
  label: string;
  value: number;
  color: string;
};

function buildItems(data: PipelineData): PipelineItem[] {
  const { chaud, tiede, froid, aRelancer } = data.parQualification;

  return [
    { label: "Chaud", value: chaud, color: "var(--status-danger)" },
    { label: "Tiède", value: tiede, color: "var(--status-warning)" },
    { label: "Froid", value: froid, color: "var(--status-new)" },
    { label: "À relancer", value: aRelancer, color: "var(--status-todo)" },
  ];
}

function formatPercentage(value: number, total: number): string {
  const ratio = total > 0 ? (value / total) * 100 : 0;
  return `${ratio.toLocaleString("fr-FR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

type SvgSegment = PipelineItem & {
  strokeDasharray: string;
  strokeDashoffset: number;
};

function buildSvgSegments(
  items: PipelineItem[],
  total: number,
  circumference: number,
): SvgSegment[] {
  if (total <= 0) return [];

  let accumulatedValue = 0;

  return items.map((item) => {
    const strokeLength = (item.value / total) * circumference;
    const strokeDashoffset = -((accumulatedValue / total) * circumference);
    accumulatedValue += item.value;

    return {
      ...item,
      strokeDasharray: `${strokeLength} ${circumference - strokeLength}`,
      strokeDashoffset,
    };
  });
}

export default function PipelineChart() {
  const { currentProject } = useProject();
  const { data, isLoading, error } = usePipeline(currentProject?.id);

  const items = useMemo(() => (data ? buildItems(data) : []), [data]);
  const total = data?.total ?? 0;

  // Paramètres SVG ajustés pour un contour net
  const radius = 54;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  const svgSegments = useMemo(
    () => buildSvgSegments(items, total, circumference),
    [items, total, circumference],
  );

  return (
    <section className={styles.panel}>
      <h2>Pipeline par statut</h2>

      {isLoading ? (
        <p className={styles.state}>Chargement du pipeline…</p>
      ) : error ? (
        <p className={styles.state}>Impossible de charger le pipeline.</p>
      ) : (
        <div className={styles.content}>
          <div className={styles.donutContainer}>
            <svg
              className={styles.donutSvg}
              viewBox="0 0 160 160"
              aria-label={`${total} devis`}
            >
              <g transform="rotate(-90 80 80)">
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={
                    total <= 0 ? EMPTY_DONUT_COLOR : "var(--border-subtle)"
                  }
                  strokeWidth={strokeWidth}
                />

                {total > 0 &&
                  svgSegments.map((segment) => (
                    <circle
                      key={segment.label}
                      cx="80"
                      cy="80"
                      r={radius}
                      fill="none"
                      stroke={segment.color}
                      strokeWidth={strokeWidth}
                      strokeDasharray={segment.strokeDasharray}
                      strokeDashoffset={segment.strokeDashoffset}
                      style={{
                        transition:
                          "stroke-dasharray 0.4s ease, stroke-dashoffset 0.4s ease",
                      }}
                    />
                  ))}
              </g>
            </svg>

            <div className={styles.donutCenter}>
              <strong>{total}</strong>
              <span>Devis</span>
            </div>
          </div>

          <ul className={styles.legend}>
            {items.map((item) => (
              <li key={item.label}>
                <span
                  className={styles.marker}
                  style={{
                    backgroundColor: item.color,
                    color: item.color,
                  }}
                />
                <span className={styles.label}>{item.label}</span>
                <strong>{item.value}</strong>
                <span className={styles.percentageBadge}>
                  {formatPercentage(item.value, total)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
