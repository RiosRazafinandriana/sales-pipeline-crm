import {
  Banknote,
  FileText,
  Percent,
  Magnet,
  Send,
  FileCheck,
  Users,
} from "lucide-react";

import type { StatCardProps } from "./StatCard";

export const mockStats: StatCardProps[] = [
  {
    title: "Chiffre d'affaires potentiel",
    value: "125 680 EUR",
    change: "+ 22,7 %",
    icon: Banknote,
    tone: "violet",
    points: [24, 29, 22, 34, 26, 21, 28, 25, 31, 35, 27, 23, 29],
  },
  {
    title: "Total devis",
    value: "356",
    change: "+ 15,3 %",
    icon: FileText,
    tone: "green",
    points: [18, 24, 22, 31, 25, 34, 29, 36, 33, 39, 35, 41, 37],
  },
  {
    title: "Taux d'engagement",
    value: "78,5 %",
    change: "+ 9,4 %",
    icon: Percent,
    tone: "orange",
    points: [31, 25, 29, 20, 38, 28, 24, 37, 27, 34, 41, 35, 39],
  },
  {
    title: "Nouveaux leads",
    value: "248",
    change: "+ 18,6 %",
    icon: Magnet,
    tone: "blue",
    points: [17, 21, 20, 28, 25, 31, 29, 36, 34, 39, 35, 43, 40],
  },
  {
    title: "Devis envoyés",
    value: "128",
    change: "+ 20,1 %",
    icon: Send,
    tone: "cyan",
    points: [20, 25, 24, 31, 29, 35, 33, 38, 32, 41, 37, 43, 39],
  },
  {
    title: "Devis acceptés",
    value: "48",
    change: "+ 16,8 %",
    icon: FileCheck,
    tone: "emerald",
    points: [15, 18, 23, 21, 29, 27, 32, 30, 36, 34, 41, 39, 44],
  },
  {
    title: "Agents commerciaux en place",
    value: "12",
    change: "+ 9,1 %",
    icon: Users,
    tone: "indigo",
    points: [21, 24, 22, 27, 25, 29, 26, 32, 30, 36, 33, 38, 35],
  },
];
