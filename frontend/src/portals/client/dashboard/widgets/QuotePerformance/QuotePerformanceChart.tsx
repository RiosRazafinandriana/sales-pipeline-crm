import { useMemo, useState } from "react";
import { useProject } from "@/app/providers/useProject";
import { useDashboardStats } from "@/entities/activity/api/activity.queries";
import styles from "./QuotePerformance.module.css";

type DisplayMode = "amount" | "count";

const WIDTH = 560;
const HEIGHT = 176;
const PADDING = { top: 18, right: 12, bottom: 30, left: 46 };

function monthLabel(month: string) {
  return new Intl.DateTimeFormat("fr-FR", { month: "short" }).format(
    new Date(`${month}-01T12:00:00`),
  );
}

function compactValue(value: number, mode: DisplayMode) {
  if (mode === "count") return String(Math.round(value));
  return new Intl.NumberFormat("fr-FR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export default function QuotePerformanceChart() {
  const { currentProject } = useProject();
  const { data, isLoading, error } = useDashboardStats(currentProject?.id);
  const [mode, setMode] = useState<DisplayMode>("amount");
  const monthly = data?.quotePerformance.monthly ?? [];

  const chart = useMemo(() => {
    const sent = monthly.map((item) =>
      mode === "amount" ? item.sentAmount : item.sentCount,
    );
    const signed = monthly.map((item) =>
      mode === "amount" ? item.signedAmount : item.signedCount,
    );
    const max = Math.max(1, ...sent, ...signed);
    const plotWidth = WIDTH - PADDING.left - PADDING.right;
    const plotHeight = HEIGHT - PADDING.top - PADDING.bottom;
    const x = (index: number) =>
      PADDING.left + (index * plotWidth) / Math.max(monthly.length - 1, 1);
    const y = (value: number) => PADDING.top + plotHeight * (1 - value / max);
    const path = (values: number[]) =>
      values
        .map(
          (value, index) =>
            `${index === 0 ? "M" : "L"} ${x(index).toFixed(1)} ${y(value).toFixed(1)}`,
        )
        .join(" ");

    return { sent, signed, max, x, y, sentPath: path(sent), signedPath: path(signed) };
  }, [mode, monthly]);

  const hasData = chart.sent.some(Boolean) || chart.signed.some(Boolean);

  return (
    <section className={styles.chartPanel}>
      <div className={styles.heading}>
        <div>
          <h2>Performance des devis</h2>
          <p>Montants envoyés et signés sur 12 mois</p>
        </div>
        <div className={styles.modeSwitch} aria-label="Unité du graphique">
          <button className={mode === "amount" ? styles.active : ""} onClick={() => setMode("amount")} type="button">Montants</button>
          <button className={mode === "count" ? styles.active : ""} onClick={() => setMode("count")} type="button">Volume</button>
        </div>
      </div>

      {isLoading ? (
        <p className={styles.state}>Chargement des performances…</p>
      ) : error ? (
        <p className={styles.state}>Impossible de charger les performances.</p>
      ) : !hasData ? (
        <p className={styles.state}>Aucune activité devis sur cette période.</p>
      ) : (
        <>
          <div className={styles.legend}>
            <span><i className={styles.sentMarker} />Envoyés</span>
            <span><i className={styles.signedMarker} />Signés</span>
          </div>
          <svg className={styles.chart} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Évolution mensuelle des devis envoyés et signés">
            {[0, 0.5, 1].map((ratio) => {
              const y = PADDING.top + (HEIGHT - PADDING.top - PADDING.bottom) * ratio;
              const value = chart.max * (1 - ratio);
              return (
                <g key={ratio}>
                  <line className={styles.gridLine} x1={PADDING.left} x2={WIDTH - PADDING.right} y1={y} y2={y} />
                  <text className={styles.axisText} x={PADDING.left - 8} y={y + 3} textAnchor="end">{compactValue(value, mode)}</text>
                </g>
              );
            })}
            <path className={styles.sentLine} d={chart.sentPath} />
            <path className={styles.signedLine} d={chart.signedPath} />
            {monthly.map((item, index) => (
              <g key={item.month}>
                <text className={styles.axisText} x={chart.x(index)} y={HEIGHT - 8} textAnchor="middle">{monthLabel(item.month)}</text>
                <circle className={styles.sentDot} cx={chart.x(index)} cy={chart.y(chart.sent[index])} r="3"><title>{`${item.month} — envoyés : ${compactValue(chart.sent[index], mode)}`}</title></circle>
                <circle className={styles.signedDot} cx={chart.x(index)} cy={chart.y(chart.signed[index])} r="3"><title>{`${item.month} — signés : ${compactValue(chart.signed[index], mode)}`}</title></circle>
              </g>
            ))}
          </svg>
        </>
      )}
    </section>
  );
}
