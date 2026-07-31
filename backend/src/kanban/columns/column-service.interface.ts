import { Transition } from "../kanban.constants";

// tag_transition est validé par ParseEnumPipe au contrôleur : les implémentations
// ne reçoivent que des valeurs de l'enum, jamais une chaîne arbitraire.
export interface IColumnService {
  process(tag_transition: Transition, payload?: any): Promise<{ success: boolean; }>;
}