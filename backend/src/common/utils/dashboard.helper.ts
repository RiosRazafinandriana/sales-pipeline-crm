export interface ChartPeriodData {
    chartPoints: number[];
    evolutionPercentage: number
}

export function generateLast12MonthKeys(): string[] {
    const keys: string[] = []
    const aujourdHui = new Date();

    for(let i = 11; i >= 0; i--) {
        const d = new Date(aujourdHui.getFullYear(), aujourdHui.getMonth(), 1);
        d.setMonth(d.getMonth() - i);
        
        const annee = d.getFullYear();
        const mois = String(d.getMonth() + 1).padStart(2, '0');
        
        keys.push(`${annee}-${mois}`);
    }
    return keys
}

export function calculateChartAndEvolution(
    monthlyValues: { [key: string]: number },
    orderedKeys: string[]
): ChartPeriodData {
    const chartPoints = orderedKeys.map(key => monthlyValues[key] || 0);

  const currentMonthValue = monthlyValues[orderedKeys[11]] || 0;
  const previousMonthValue = monthlyValues[orderedKeys[10]] || 0;

  let evolutionPercentage = 0;

  if (previousMonthValue > 0) {
    evolutionPercentage = Number((((currentMonthValue - previousMonthValue) / previousMonthValue) * 100).toFixed(1));
  } else if (previousMonthValue === 0 && currentMonthValue > 0) {
    evolutionPercentage = 100;
  }

  return { chartPoints, evolutionPercentage };
}