// Erreurs métier de la couche de synchronisation d'état.
// Volontairement découplées de NestJS pour garder cette couche pure et testable
// sans framework : le mapping vers un code HTTP se fera dans la couche
// applicative (orchestrateur, Phase 2).

export class StateRuleError extends Error {}

// Transition de statut absente de la table de transition (ex: nouveau -> acquis).
export class IllegalTransitionError extends StateRuleError {
  constructor(
    readonly entity: string,
    readonly from: string,
    readonly to: string,
  ) {
    super(`Transition illégale (${entity}) : "${from}" -> "${to}".`);
    this.name = 'IllegalTransitionError';
  }
}

// L'issue autorise plusieurs cibles et aucune n'a été choisie.
export class MissingOutcomeChoiceError extends StateRuleError {
  constructor(
    readonly outcome: string,
    readonly allowed: readonly string[],
  ) {
    super(
      `L'issue "${outcome}" requiert un choix parmi : ${allowed.join(', ')}.`,
    );
    this.name = 'MissingOutcomeChoiceError';
  }
}

// Cible choisie incohérente avec l'issue.
export class InvalidOutcomeChoiceError extends StateRuleError {
  constructor(
    readonly outcome: string,
    readonly chosen: string,
    readonly allowed: readonly string[],
  ) {
    super(
      `Choix "${chosen}" invalide pour l'issue "${outcome}". Attendu : ${
        allowed.length ? allowed.join(', ') : 'aucun changement'
      }.`,
    );
    this.name = 'InvalidOutcomeChoiceError';
  }
}
