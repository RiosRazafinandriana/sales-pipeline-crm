# Charte graphique Monetiq Flow

## Direction visuelle inspirée d’OpenRouter — Dark SaaS minimaliste

Cette charte remplace la direction précédente par une identité plus sobre, plus technique et plus premium.

L’objectif est de rapprocher Monetiq Flow du langage visuel des meilleurs SaaS B2B actuels :

- interface très sombre ;
- surfaces presque noires ;
- bordures fines ;
- forte lisibilité ;
- densité maîtrisée ;
- accent coloré vif utilisé avec parcimonie ;
- navigation latérale structurée ;
- tableaux clairs et compacts ;
- aucun effet décoratif inutile.

Monetiq Flow conserve son identité propre grâce au vert, au bleu marine et à l’or du logo, mais adopte une exécution plus minimaliste et plus mature.

---

# 1. Direction artistique

## Positionnement

Monetiq Flow doit donner l’impression d’un outil de pilotage commercial fiable, rapide et haut de gamme.

La nouvelle direction doit évoquer :

**Précision — Contrôle — Vitesse — Fiabilité**

## Principes visuels

- Fond très sombre, presque noir.
- Contraste élevé entre le contenu et les surfaces.
- Accent vert sarcelle pour les actions et les états actifs.
- Or réservé à la valeur financière et aux opportunités importantes.
- Bordures très fines pour structurer les zones.
- Très peu d’ombres.
- Aucun grand glow permanent.
- Coins légèrement arrondis.
- Interface dense mais lisible.
- Hiérarchie typographique nette.
- Icônes simples en outline.

---

# 2. Palette principale

| Nom                  |       HEX |          RGB | Rôle                    |
| -------------------- | --------: | -----------: | ----------------------- |
| **Monetiq Black**    | `#050807` |      5, 8, 7 | Fond principal          |
| **Deep Graphite**    | `#090D0C` |    9, 13, 12 | Sidebar et header       |
| **Surface Dark**     | `#0D1210` |   13, 18, 16 | Cartes et tableaux      |
| **Surface Elevated** | `#121815` |   18, 24, 21 | Menus, modales, hover   |
| **Border Dark**      | `#202823` |   32, 40, 35 | Bordures principales    |
| **Border Subtle**    | `#171E1A` |   23, 30, 26 | Séparateurs subtils     |
| **Flow Green**       | `#1B8F76` | 27, 143, 118 | Accent principal        |
| **Flow Green Soft**  | `#24A98D` | 36, 169, 141 | Hover et variantes      |
| **Flow Green Deep**  | `#0F594B` |   15, 89, 75 | État actif sombre       |
| **Performance Gold** | `#E8AD24` | 232, 173, 36 | CA, valeur, opportunité |
| **Info Blue**        | `#4EA1FF` | 78, 161, 255 | Information             |
| **Danger Red**       | `#F05D68` | 240, 93, 104 | Erreur et retard        |

---

# 3. Dark Mode par défaut

## Fonds et surfaces

| Élément             |               Couleur |
| ------------------- | --------------------: |
| Fond application    |             `#050807` |
| Sidebar             |             `#070B09` |
| Header              |             `#070B09` |
| Surface principale  |             `#090D0C` |
| Carte               |             `#0D1210` |
| Carte élevée        |             `#121815` |
| Tableau             |             `#0A0F0D` |
| Ligne hover         |             `#111713` |
| Élément sélectionné |             `#10211D` |
| Overlay modal       | `rgba(0, 0, 0, 0.72)` |

## Textes

| Rôle             |   Couleur |
| ---------------- | --------: |
| Texte principal  | `#F5F7F5` |
| Texte secondaire | `#A9B1AC` |
| Texte discret    | `#727C76` |
| Texte désactivé  | `#4F5852` |
| Texte inversé    | `#071008` |
| Lien             | `#1B8F76` |

## Bordures

| Rôle             |   Couleur |
| ---------------- | --------: |
| Bordure standard | `#202823` |
| Bordure subtile  | `#171E1A` |
| Bordure active   | `#1B8F76` |
| Bordure danger   | `#F05D68` |

---

# 4. Light Mode

## Fonds et surfaces

| Élément             |   Couleur |
| ------------------- | --------: |
| Fond application    | `#F6F8F6` |
| Sidebar             | `#FFFFFF` |
| Header              | `#FFFFFF` |
| Surface principale  | `#FFFFFF` |
| Carte               | `#FFFFFF` |
| Surface secondaire  | `#F1F4F1` |
| Ligne hover         | `#EEF5F3` |
| Élément sélectionné | `#E7F4F1` |
| Bordure standard    | `#DDE3DE` |
| Bordure subtile     | `#E9EDE9` |

## Textes

| Rôle             |   Couleur |
| ---------------- | --------: |
| Texte principal  | `#111511` |
| Texte secondaire | `#59615B` |
| Texte discret    | `#7D867F` |
| Texte désactivé  | `#A8AFAA` |
| Lien             | `#14715F` |

---

# 5. Accent principal

```css
--accent: #1b8f76;
--accent-hover: #24a98d;
--accent-active: #14715f;
--accent-muted: rgba(27, 143, 118, 0.12);
--accent-border: rgba(27, 143, 118, 0.32);
```

Utilisation :

- bouton principal ;
- état actif ;
- lien important ;
- badge sélectionné ;
- indicateur de progression ;
- valeur positive ;
- toggle actif ;
- point de notification ;
- focus clavier.

Le vert ne doit pas être utilisé sur de grandes surfaces.

---

# 6. Couleurs fonctionnelles

| Statut            |   Couleur | Fond Dark | Fond Light |
| ----------------- | --------: | --------: | ---------: |
| **Nouveau**       | `#4EA1FF` | `#11253A` |  `#E8F2FF` |
| **À traiter**     | `#A875FF` | `#241735` |  `#F2EAFE` |
| **En cours**      | `#38C6D9` | `#0F2B2F` |  `#E6F8FA` |
| **En attente**    | `#E8AD24` | `#302611` |  `#FFF5D8` |
| **Validé**        | `#44B88F` | `#102A24` |  `#E7F4F1` |
| **Devis accepté** | `#1B8F76` | `#102B25` |  `#E6F4F1` |
| **En retard**     | `#F05D68` | `#341719` |  `#FDEBED` |
| **Perdu**         | `#9D7B82` | `#251D1F` |  `#F3ECEE` |
| **Sans activité** | `#7C8580` | `#1E2420` |  `#EEF1EF` |
| **Automatisé**    | `#42BFA0` | `#102B25` |  `#E6F4F1` |

---

# 7. Typographie

## Polices

- **Titres** : `Geist`
- **Interface, tableaux et textes** : `Inter`

```css
font-family: "Geist", "Inter", sans-serif;
```

| Élément          |     Taille |      Poids |
| ---------------- | ---------: | ---------: |
| H1               | 28 à 32 px |        700 |
| H2               | 22 à 24 px |        650 |
| H3               | 17 à 19 px |        600 |
| Titre de carte   | 14 à 16 px |        600 |
| Texte principal  |      14 px |        400 |
| Texte secondaire |      13 px |        400 |
| Tableau          |      13 px | 400 ou 500 |
| Badge            | 11 à 12 px |        600 |
| Bouton           | 13 à 14 px |        600 |
| KPI              | 28 à 36 px |        650 |

```css
font-variant-numeric: tabular-nums;
```

---

# 8. Sidebar

```css
--sidebar-width: 248px;
--sidebar-collapsed-width: 72px;
```

```css
.sidebar {
  background: #070b09;
  border-right: 1px solid #171e1a;
}
```

```css
.navItem {
  height: 36px;
  padding: 0 12px;
  border-radius: 7px;
  color: #a9b1ac;
  font-size: 14px;
  font-weight: 500;
}

.navItem:hover {
  background: #101512;
  color: #f5f7f5;
}

.navItemActive {
  background: #10211d;
  color: #1b8f76;
}
```

```css
.navSectionLabel {
  color: #67716b;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
```

---

# 9. Header

```css
--header-height: 62px;
```

```css
.header {
  background: #070b09;
  border-bottom: 1px solid #171e1a;
}
```

```css
.searchInput {
  height: 38px;
  background: #0d1210;
  border: 1px solid #202823;
  border-radius: 8px;
  color: #f5f7f5;
}
```

---

# 10. Cartes

```css
.card {
  background: #0d1210;
  border: 1px solid #202823;
  border-radius: 10px;
}
```

```css
.cardInteractive:hover {
  background: #101612;
  border-color: #2b352e;
}
```

Éviter les ombres fortes, les gros gradients et les halos permanents.

---

# 11. Boutons

## Primaire

```css
.buttonPrimary {
  height: 36px;
  padding: 0 14px;
  background: #1b8f76;
  color: #071008;
  border: 1px solid #1b8f76;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 650;
}

.buttonPrimary:hover {
  background: #24a98d;
}
```

## Secondaire

```css
.buttonSecondary {
  height: 36px;
  padding: 0 14px;
  background: #0d1210;
  color: #f5f7f5;
  border: 1px solid #202823;
  border-radius: 8px;
}
```

## Ghost

```css
.buttonGhost {
  background: transparent;
  color: #a9b1ac;
  border: none;
}
```

---

# 12. Formulaires

```css
.input {
  height: 38px;
  padding: 0 12px;
  background: #090d0c;
  color: #f5f7f5;
  border: 1px solid #202823;
  border-radius: 8px;
}

.input:focus {
  outline: none;
  border-color: #24a98d;
  box-shadow: 0 0 0 3px rgba(27, 143, 118, 0.1);
}
```

---

# 13. Tableaux

```css
.tableContainer {
  background: #090d0c;
  border: 1px solid #202823;
  border-radius: 10px;
  overflow: hidden;
}
```

```css
.tableHeader {
  height: 46px;
  background: #0d1210;
  color: #a9b1ac;
  border-bottom: 1px solid #202823;
  font-size: 13px;
  font-weight: 500;
}
```

```css
.tableRow {
  min-height: 52px;
  border-bottom: 1px solid #171e1a;
  color: #dfe4e0;
}

.tableRow:hover {
  background: #101512;
}
```

---

# 14. Badges

```css
.badge {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 8px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
}
```

```css
.badgeSuccess {
  color: #1b8f76;
  background: rgba(27, 143, 118, 0.1);
  border: 1px solid rgba(27, 143, 118, 0.18);
}
```

---

# 15. KPI

```css
.kpiValue {
  color: #f5f7f5;
  font-size: 32px;
  font-weight: 650;
}

.kpiFinancial {
  color: #e8ad24;
}
```

Les KPI doivent rester sobres, sans grande illustration de fond.

---

# 16. Icônes

- Bibliothèque : `Lucide Icons`
- Style : outline
- Épaisseur : `1.75px`
- Tailles : `16px`, `18px`, `20px`
- Couleur inactive : `#7F8983`
- Couleur active : `#1B8F76`

---

# 17. Graphiques

Palette recommandée :

1. `#1B8F76`
2. `#4EA1FF`
3. `#E8AD24`
4. `#A875FF`
5. `#38C6D9`
6. `#7C8580`
7. `#F05D68`

```css
--chart-grid: #1b221e;
--chart-axis: #69736d;
```

---

# 18. Modales et menus

```css
.modal {
  background: #0d1210;
  border: 1px solid #28312b;
  border-radius: 12px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
}
```

```css
.dropdown {
  background: #101512;
  border: 1px solid #28312b;
  border-radius: 9px;
  padding: 6px;
}
```

---

# 19. Rayons

```css
--radius-xs: 4px;
--radius-sm: 6px;
--radius-md: 8px;
--radius-lg: 10px;
--radius-xl: 12px;
```

---

# 20. Espacements

```css
--space-1: 4px;
--space-2: 8px;
--space-3: 12px;
--space-4: 16px;
--space-5: 20px;
--space-6: 24px;
--space-8: 32px;
--space-10: 40px;
--space-12: 48px;
```

---

# 21. Animations

```css
--duration-fast: 100ms;
--duration-normal: 150ms;
--duration-slow: 220ms;
--ease-standard: cubic-bezier(0.2, 0, 0, 1);
```

Éviter les néons, particules et animations longues.

---

# 22. Logo dans la sidebar

## Sidebar ouverte

- symbole à gauche ;
- texte `MONETIQ FLOW` à droite ;
- aucune baseline ;
- hauteur totale de 30 à 34 px ;
- partie principale blanche ;
- courbe verte ;
- barres dorées.

## Sidebar réduite

Utiliser uniquement le symbole.

---

# 23. Tokens CSS complets

```css
:root {
  color-scheme: dark;

  --brand-green: #1b8f76;
  --brand-green-hover: #24a98d;
  --brand-green-active: #14715f;
  --brand-green-deep: #0f594b;
  --brand-gold: #e8ad24;
  --brand-blue: #4ea1ff;

  --bg-app: #050807;
  --bg-sidebar: #070b09;
  --bg-header: #070b09;
  --bg-surface: #090d0c;
  --bg-card: #0d1210;
  --bg-elevated: #121815;
  --bg-hover: #101512;
  --bg-selected: #10211d;

  --text-primary: #f5f7f5;
  --text-secondary: #a9b1ac;
  --text-muted: #727c76;
  --text-disabled: #4f5852;
  --text-inverse: #071008;

  --border-default: #202823;
  --border-subtle: #171e1a;
  --border-strong: #303a33;
  --border-focus: #24a98d;

  --status-info: #4ea1ff;
  --status-progress: #38c6d9;
  --status-success: #1b8f76;
  --status-warning: #e8ad24;
  --status-danger: #f05d68;
  --status-neutral: #7c8580;
  --status-purple: #a875ff;

  --font-heading: "Geist", "Inter", sans-serif;
  --font-interface: "Inter", sans-serif;

  --radius-xs: 4px;
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 10px;
  --radius-xl: 12px;

  --sidebar-width: 248px;
  --sidebar-collapsed-width: 72px;
  --header-height: 62px;

  --duration-fast: 100ms;
  --duration-normal: 150ms;
  --duration-slow: 220ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
}
```

## Light Mode

```css
[data-theme="light"] {
  color-scheme: light;

  --brand-green: #14715f;
  --brand-green-hover: #0f594b;
  --brand-green-active: #0b493e;

  --bg-app: #f6f8f6;
  --bg-sidebar: #ffffff;
  --bg-header: #ffffff;
  --bg-surface: #ffffff;
  --bg-card: #ffffff;
  --bg-elevated: #ffffff;
  --bg-hover: #eef5f3;
  --bg-selected: #e7f4f1;

  --text-primary: #111511;
  --text-secondary: #59615b;
  --text-muted: #7d867f;
  --text-disabled: #a8afaa;
  --text-inverse: #ffffff;

  --border-default: #dde3de;
  --border-subtle: #e9ede9;
  --border-strong: #cbd3cc;
  --border-focus: #1b8f76;
}
```

---

# 24. Résultat attendu

Monetiq Flow doit ressembler à un centre de contrôle commercial premium :

- sombre ;
- rapide ;
- précis ;
- structuré ;
- orienté données ;
- immédiatement lisible.

L’identité conserve les couleurs de Monetiq Flow tout en adoptant la sobriété et la densité visuelle d’un SaaS moderne inspiré d’OpenRouter.
