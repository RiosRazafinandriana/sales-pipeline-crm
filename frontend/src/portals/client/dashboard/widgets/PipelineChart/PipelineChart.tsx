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
    { label: "Tiede", value: tiede, color: "#ff9f0a", className: styles.orange },
    { label: "Froid", value: froid, color: "#2f67ff", className: styles.blue },
    {
      label: "A relancer",
      value: aRelancer,
      color: "#ffd21c",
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

function buildDonutBackground(items: PipelineItem[], total: number): string {
  if (total <= 0) {
    return EMPTY_DONUT_COLOR;
  }

  let cursor = 0;
  const stops = items.map((item) => {
    const start = (cursor / total) * 360;
    cursor += item.value;
    const end = (cursor / total) * 360;
    return `${item.color} ${start}deg ${end}deg`;
  });

  return `conic-gradient(${stops.join(", ")})`;
}

export default function PipelineChart() {
  const { currentProject } = useProject();
  const { data, isLoading, error } = usePipeline(currentProject?.id);

  const items = useMemo(() => (data ? buildItems(data) : []), [data]);
  const total = data?.total ?? 0;
  const donutBackground = useMemo(
    () => buildDonutBackground(items, total),
    [items, total],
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
          <div
            className={styles.donut}
            style={{ background: donutBackground }}
            aria-label={`${total} devis`}
          >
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
