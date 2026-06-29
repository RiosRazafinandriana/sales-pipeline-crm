import styles from "./PipelineChart.module.css";

const pipelineItems = [
  { label: "Qualification leads", value: 128, className: styles.blue },
  { label: "Suivi envoi devis", value: 82, className: styles.cyan },
  { label: "Relances a valider", value: 76, className: styles.orange },
  { label: "Relances envoyees", value: 48, className: styles.green },
  { label: "Erreurs automation", value: 22, className: styles.red },
];

export default function PipelineChart() {
  return (
    <section className={styles.panel}>
      <h2>Automatisations par type</h2>

      <div className={styles.content}>
        <div className={styles.donut} aria-label="356 evenements">
          <div className={styles.donutCenter}>
            <strong>356</strong>
            <span>evenements</span>
          </div>
        </div>

        <ul className={styles.legend}>
          {pipelineItems.map((item) => (
            <li key={item.label}>
              <span className={`${styles.marker} ${item.className}`} />
              <span className={styles.label}>{item.label}</span>
              <strong>{item.value}</strong>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
