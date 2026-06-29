import styles from "./PipelineChart.module.css";

const pipelineItems = [
  { label: "Chaud", value: 128, percentage: "35,9%", className: styles.red },
  { label: "Tiede", value: 96, percentage: "27,0%", className: styles.orange },
  { label: "Froid", value: 84, percentage: "23,6%", className: styles.blue },
  {
    label: "A relancer",
    value: 48,
    percentage: "13,5%",
    className: styles.yellow,
  },
];

export default function PipelineChart() {
  return (
    <section className={styles.panel}>
      <h2>Pipeline par statut</h2>

      <div className={styles.content}>
        <div className={styles.donut} aria-label="356 devis">
          <div className={styles.donutCenter}>
            <strong>356</strong>
            <span>Devis</span>
          </div>
        </div>

        <ul className={styles.legend}>
          {pipelineItems.map((item) => (
            <li key={item.label}>
              <span className={`${styles.marker} ${item.className}`} />
              <span className={styles.label}>{item.label}</span>
              <strong>
                {item.value} <span>({item.percentage})</span>
              </strong>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
