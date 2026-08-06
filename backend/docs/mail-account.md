# Compte Google commercial

## Variables d'environnement

```env
GMAIL_CLIENT_ID=
GMAIL_CLIENT_SECRET=
GMAIL_REDIRECT_URI=http://localhost:3000/api/commercial/mail/callback/google
MAIL_TOKEN_ENCRYPTION_KEY=
MAIL_OAUTH_STATE_SECRET=
FRONTEND_URL=http://localhost:5173
```

- `GMAIL_REDIRECT_URI` doit correspondre exactement à l'URI autorisée dans
  Google Cloud Console. En production, remplacer l'origine par celle du backend.
- `MAIL_TOKEN_ENCRYPTION_KEY` doit être un secret aléatoire stable d'au moins
  32 caractères. Le modifier rend les comptes déjà connectés illisibles.
- `MAIL_OAUTH_STATE_SECRET` signe l'état OAuth pendant 10 minutes. À défaut, le
  backend utilise `JWT_ACCESS_SECRET`.

## Base de données

La table `mail_accounts` de `database/schema.sql` stocke un seul compte par
utilisateur et fournisseur. Le refresh token Google y est chiffré avec
AES-256-GCM; il n'est jamais renvoyé au frontend.

Le consentement demande `gmail.send` et `calendar.events`. Les comptes connectés
avant l'ajout de Calendar doivent être reconnectés une fois. Les rendez-vous
restent enregistrés dans Monetiq Flow même si Google est indisponible.

## Routes

- `GET /api/commercial/mail/account`
- `GET /api/commercial/mail/accounts/google/authorize`
- `GET /api/commercial/mail/callback/google`
- `POST /api/commercial/mail/send`
- `DELETE /api/commercial/mail/account`

Toutes les routes sauf le callback Google exigent un JWT commercial. L'identité
du propriétaire du compte est toujours lue depuis ce JWT.

### Envoi avec pièces jointes

La route d'envoi attend un corps `multipart/form-data` avec les champs `to`,
`subject`, `body`, éventuellement `qualifiedLeadId`, et jusqu'à cinq champs
`attachments`.

- Formats acceptés : PDF, DOCX, XLSX, PNG, JPG et JPEG.
- Taille maximale : 5 Mo par fichier et 20 Mo au total.
- Le backend contrôle l'extension et la signature binaire du fichier. Le type
  MIME déclaré par le navigateur n'est pas considéré comme une preuve.
- Les fichiers sont conservés en mémoire uniquement pendant l'envoi et ne sont
  pas enregistrés dans la base de données.
