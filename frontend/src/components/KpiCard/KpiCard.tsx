import React from 'react';
import styles from './KpiCard.module.css';
// Importez vos icônes (ex: lucide-react, react-icons, etc.)
// Importez votre composant de graphique (ex: recharts, chart.js)

export interface KpiData {
  id: string;
  title: string;
  value: string | number;
  trendPercentage: number;
  isPositiveTrend: boolean;
  iconName: 'euro' | 'file' | 'target' | 'users' | 'send' | 'check';
  colorTheme: 'purple' | 'green' | 'orange' | 'blue' | 'light-blue';
  sparklineData: number[]; // Vos données pour le mini-graphique
}

export const KpiCard: React.FC<{ data: KpiData }> = ({ data }) => {
  const { title, value, trendPercentage, isPositiveTrend, colorTheme } = data;

  // Permet de lier dynamiquement la string du thème à la classe du CSS Module
  const getThemeClass = (theme: string) => {
    switch (theme) {
      case 'purple': return styles.themePurple;
      case 'green': return styles.themeGreen;
      // Ajoutez 'orange', 'blue' ici de la même manière
      default: return styles.themePurple;
    }
  };

  return (
    <div className={`${styles.card} ${getThemeClass(colorTheme)}`}>
      
      <div className={styles.header}>
        <div className={styles.iconWrapper}>
          {/* Votre composant d'icône ici */}
          <span>Icon</span> 
        </div>
        <span className={styles.title}>{title}</span>
      </div>
      
      <div className={styles.body}>
        <div className={styles.value}>{value}</div>
        
        <div className={styles.trendContainer}>
          <span className={isPositiveTrend ? styles.trendPositive : styles.trendNegative}>
            {isPositiveTrend ? '↑' : '↓'} {trendPercentage} %
          </span>
          <span className={styles.trendLabel}>vs période précédente</span>
        </div>
      </div>

      <div className={styles.footer}>
        {/* Emplacement pour votre composant graphique Sparkline */}
      </div>

    </div>
  );
};