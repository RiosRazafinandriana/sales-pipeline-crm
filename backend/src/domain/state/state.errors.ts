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

export class MissingRecontactDateError extends StateRuleError {
  constructor(readonly reason: string) {
    super(`Une date de rappel est requise : ${reason}.`);
    this.name = 'MissingRecontactDateError';
  }
}

export class UnexpectedRecontactDateError extends StateRuleError {
  constructor(readonly reason: string) {
    super(`Aucune date de rappel n'est attendue ici : ${reason}.`);
    this.name = 'UnexpectedRecontactDateError';
  }
}

export class InvalidRecontactDateError extends StateRuleError {
  constructor(readonly value: string) {
    super(
      `Date de rappel invalide : "${value}" (attendu : ISO 8601, à venir).`,
    );
    this.name = 'InvalidRecontactDateError';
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
