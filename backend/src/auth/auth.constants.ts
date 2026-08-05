// Coût bcrypt partagé par tous les modules qui hachent un mot de passe.
// Une valeur unique évite que deux flux de création produisent des hachages de
// robustesse différente pour un même produit.
export const BCRYPT_ROUNDS = 10;
