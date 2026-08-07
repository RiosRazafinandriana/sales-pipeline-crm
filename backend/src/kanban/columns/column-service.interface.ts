import { Transition } from 'src/domain';

export type TransitionContext = {
  expectedVersion?: number;
};

// tag_transition est validé par ParseEnumPipe au contrôleur : les implémentations
// ne reçoivent que des valeurs de l'enum, jamais une chaîne arbitraire.
export interface IColumnService {
  process(
    tag_transition: Transition,
    payload?: any,
    context?: TransitionContext,
  ): Promise<{ success: boolean }>;
}
