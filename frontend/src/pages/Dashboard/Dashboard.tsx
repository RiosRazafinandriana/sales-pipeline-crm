import React from 'react';
import { KpiCard, type KpiData } from '../../components/KpiCard/KpiCard';
import styles from './Dashboard.module.css';

// Exemple de données calquées sur votre image
const mockKpiData: KpiData[] = [
  {
    id: 'ca-potentiel',
    title: "Chiffre d'affaires potentiel",
    value: "125 680 €",
    trendPercentage: 22.7,
    isPositiveTrend: true,
    iconName: 'euro',
    colorTheme: 'purple',
    sparklineData: [10, 15, 8, 12, 20, 18, 25]
  },
  {
    id: 'total-devis',
    title: "Total devis",
    value: 356,
    trendPercentage: 15.3,
    isPositiveTrend: true,
    iconName: 'file',
    colorTheme: 'green',
    sparklineData: [5, 10, 12, 8, 14, 15, 13]
  },
  {
    id: 'taux-engagement',
    title: "Taux d'engagement",
    value: "78.5%",
    trendPercentage: 9.4,
    isPositiveTrend: true,
    iconName: 'file',
    colorTheme: 'orange',
    sparklineData: [5, 10, 12, 8, 14, 15, 13]
  },
  {
    id: 'nouveaux-leads',
    title: "Nouveaux leads",
    value: 248,
    trendPercentage: 18.6,
    isPositiveTrend: true,
    iconName: 'file',
    colorTheme: 'blue',
    sparklineData: [5, 10, 12, 8, 14, 15, 13]
  },
  {
    id: 'taux-engagement',
    title: "Taux d'engagement",
    value: "78.5%",
    trendPercentage: 9.4,
    isPositiveTrend: true,
    iconName: 'file',
    colorTheme: 'green',
    sparklineData: [5, 10, 12, 8, 14, 15, 13]
  },
  {
    id: 'taux-engagement',
    title: "Taux d'engagement",
    value: "78.5%",
    trendPercentage: 9.4,
    isPositiveTrend: true,
    iconName: 'file',
    colorTheme: 'green',
    sparklineData: [5, 10, 12, 8, 14, 15, 13]
  },
  {
    id: 'taux-engagement',
    title: "Taux d'engagement",
    value: "78.5%",
    trendPercentage: 9.4,
    isPositiveTrend: true,
    iconName: 'file',
    colorTheme: 'green',
    sparklineData: [5, 10, 12, 8, 14, 15, 13]
  },
];

export const Dashboard: React.FC = () => {
  const totalCards = mockKpiData.length; // Calcule dynamiquement (ici 7)

  return (
    <div className={styles.dashboardContainer}>
      <div 
        className={styles.kpiGrid} 
        // CRUCIAL : On injecte le nombre de colonnes pour le grand écran ici
        style={{ gridTemplateColumns: `repeat(${totalCards}, minmax(0, 1fr))` }}
      >
        {mockKpiData.map((kpi) => (
          <KpiCard key={kpi.id} data={kpi} />
        ))}
      </div>
    </div>
  );
};