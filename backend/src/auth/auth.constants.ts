// Coût bcrypt partagé par tous les modules qui hachent un mot de passe.
// Une valeur unique évite que deux flux de création produisent des hachages de
// robustesse différente pour un même produit.
export const BCRYPT_ROUNDS = 10;

export const NO_ACTIVE_PROJECT_CODE = 'NO_ACTIVE_PROJECT';
export const NO_ACTIVE_PROJECT_MESSAGE =
  "Vous n'avez actuellement aucun projet actif.";
export const NO_ACTIVE_PROJECT_ASSIGNMENT_MESSAGE =
  'Aucun projet actif ne vous est actuellement affecté.';
