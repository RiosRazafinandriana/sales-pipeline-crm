import { CalendarDays, ChevronDown } from "lucide-react";
import styles from "./ActivityChart.module.css";

type Series = {
  label: string;
  shortLabel: string;
  color: string;
  values: number[];
};

const xLabels = ["12 mai", "16 mai", "19 mai", "23 mai", "26 mai", "30 mai", "2 juin", "6 juin", "9 juin"];

const series: Series[] = [
  {
    label: "Qualifications",
    shortLabel: "Qualif.",
    color: "#3474ff",
    values: [42, 58, 72, 66, 75, 83, 69, 79, 68],
  },
  {
    label: "Devis détectés",
    shortLabel: "Devis",
    color: "#19c2d6",
    values: [25, 36, 44, 49, 45, 58, 46, 51, 42],
  },
  {
    label: "Relances à valider",
    shortLabel: "A valider",
    color: "#ffa51a",
    values: [12, 18, 21, 25, 29, 33, 27, 28, 24],
  },
  {
    label: "Relances envoyées",
    shortLabel: "Envoyées",
    color: "#2acc68",
    values: [9, 14, 19, 24, 27, 31, 22, 25, 18],
  },
  {
    label: "Erreurs",
    shortLabel: "Erreurs",
    color: "#ff5363",
    values: [0, 1, 1, 0, 2, 1, 0, 2, 2],
  },
];

const chart = {
  width: 620,
  height: 300,
  left: 44,
  right: 20,
  top: 40,
  bottom: 48,
  max: 100,
};

function getPoint(value: number, index: number) {
  const innerWidth = chart.width - chart.left - chart.right;
  const innerHeight = chart.height - chart.top - chart.bottom;
  const x = chart.left + (innerWidth / (xLabels.length - 1)) * index;
  const y = chart.top + innerHeight - (value / chart.max) * innerHeight;

  return { x, y };
}

function getPath(values: number[]) {
  return values
    .map((value, index) => {
      const { x, y } = getPoint(value, index);
      return `${index === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

export default function ActivityChart() {
  return (
    <section className={styles.panel}>
      <header className={styles.header}>
        <h2>Activité récente des automatisations</h2>
        <button className={styles.dateRange} type="button">
          <CalendarDays size={16} />
          <span>12 mai - 11 juin 2024</span>
          <ChevronDown size={16} />
        </button>
      </header>

      <ul className={styles.legend}>
        {series.map((item) => (
          <li key={item.label}>
            <span style={{ backgroundColor: item.color }} />
            {item.label}
          </li>
        ))}
      </ul>

      <div className={styles.chartArea}>
        <svg className={styles.chart} viewBox={`0 0 ${chart.width} ${chart.height}`} role="img">
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = getPoint(tick, 0).y;
            return (
              <g key={tick}>
                <text x="18" y={y + 4}>
                  {tick}
                </text>
                <line x1={chart.left} x2={chart.width - chart.right} y1={y} y2={y} />
              </g>
            );
          })}

          {xLabels.map((label, index) => {
            const { x } = getPoint(0, index);
            return (
              <text key={label} className={styles.axisLabel} x={x} y={chart.height - 18}>
                {label}
              </text>
            );
          })}

          {series.map((item) => (
            <g key={item.label}>
              <path className={styles.lineGlow} d={getPath(item.values)} stroke={item.color} />
              <path className={styles.line} d={getPath(item.values)} stroke={item.color} />
              {item.values.map((value, index) => {
                const { x, y } = getPoint(value, index);
                return (
                  <circle
                    key={`${item.label}-${index}`}
                    className={styles.dot}
                    cx={x}
                    cy={y}
                    r="2.7"
                    fill={item.color}
                  />
                );
              })}
            </g>
          ))}
        </svg>

        <div className={styles.tooltip}>
          <strong>9 juin 2024</strong>
          {[
            ["Qualifications", 68, "#3474ff"],
            ["Devis détectés", 42, "#19c2d6"],
            ["À valider", 24, "#ffa51a"],
            ["Envoyées", 18, "#2acc68"],
            ["Erreurs", 2, "#ff5363"],
          ].map(([label, value, color]) => (
            <div className={styles.tooltipRow} key={label}>
              <span style={{ backgroundColor: color as string }} />
              <p>{label}</p>
              <b>{value}</b>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
