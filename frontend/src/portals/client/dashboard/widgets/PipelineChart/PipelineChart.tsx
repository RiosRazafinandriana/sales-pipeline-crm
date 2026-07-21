import { useMemo } from "react";
import { useProject } from "@/app/providers/useProject";
import { usePipeline } from "./pipeline.queries";
import type { PipelineData } from "./pipeline.types";
import styles from "./PipelineChart.module.css";

const EMPTY_DONUT_COLOR = "rgba(50, 106, 170, 0.35)";

type PipelineItem = {
  label: string;
  value: number;
  color: string;
  className: string;
};

function buildItems(data: PipelineData): PipelineItem[] {
  const { chaud, tiede, froid, aRelancer } = data.parQualification;

  return [
    { label: "Chaud", value: chaud, color: "#ff343f", className: styles.red },
    {
      label: "Tiède",
      value: tiede,
      color: "#ff9f0a",
      className: styles.orange,
    },
    { label: "Froid", value: froid, color: "#2f67ff", className: styles.blue },
    {
      label: "À relancer",
      value: aRelancer,
      color: "#a0087f",
      className: styles.yellow,
    },
  ];
}

function formatPercentage(value: number, total: number): string {
  const ratio = total > 0 ? (value / total) * 100 : 0;
  return `${ratio.toLocaleString("fr-FR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

// Calcul mathématique des arcs SVG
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
    // On décale chaque segment selon la somme des segments précédents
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

  // Paramètres SVG
  const radius = 56;
  const strokeWidth = 24;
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
        <p className={styles.state}>Impossible de charger le pipeline devis.</p>
      ) : (
        <div className={styles.content}>
          {/* Donut Vectoriel Haute Définition */}
          <div className={styles.donutContainer}>
            <svg
              className={styles.donutSvg}
              viewBox="0 0 160 160"
              aria-label={`${total} devis`}
            >
              <g transform="rotate(-90 80 80)">
                {/* Cercle d'arrière-plan si vide ou sous-jacent */}
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={
                    total <= 0 ? EMPTY_DONUT_COLOR : "rgba(255, 255, 255, 0.03)"
                  }
                  strokeWidth={strokeWidth}
                />

                {/* Arcs de cercle SVG */}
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
                          "stroke-dasharray 0.5s ease, stroke-dashoffset 0.5s ease",
                      }}
                    />
                  ))}
              </g>
            </svg>

            {/* Texte Central */}
            <div className={styles.donutCenter}>
              <strong>{total}</strong>
              <span>Devis</span>
            </div>
          </div>

          <ul className={styles.legend}>
            {items.map((item) => (
              <li key={item.label}>
                <span className={`${styles.marker} ${item.className}`} />
                <span className={styles.label}>{item.label}</span>
                <strong>
                  {item.value}{" "}
                  <span>({formatPercentage(item.value, total)})</span>
                </strong>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
