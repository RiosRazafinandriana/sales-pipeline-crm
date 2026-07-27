// Fais de la narration à chaque cas d'erreur quand un truc pète 
export class StateRuleError extends Error {}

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
