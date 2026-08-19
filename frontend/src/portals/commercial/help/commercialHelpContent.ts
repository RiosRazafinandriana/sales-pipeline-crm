export type HelpCategoryId =
  | "demarrer"
  | "actions"
  | "leads"
  | "devis"
  | "agenda"
  | "repere";

export type HelpCapture = {
  src: string;
  alt: string;
  label: string;
};

export type HelpArticle = {
  id: string;
  categoryId: HelpCategoryId;
  title: string;
  summary: string;
  objective: string;
  prerequisites?: string;
  keywords: string[];
  steps: string[];
  expected: string;
  tip?: string;
  mobileNote?: string;
  appPath?: string;
  appLabel?: string;
  nextArticleId?: string;
  captures: HelpCapture[];
  isManagerResource?: boolean;
};

export const helpCategories: Array<{
  id: HelpCategoryId;
  label: string;
  description: string;
}> = [
  {
    id: "demarrer",
    label: "Bien démarrer",
    description: "Se repérer dès la première connexion.",
  },
  {
    id: "actions",
    label: "Mes actions",
    description: "Traiter les priorités, appels et rappels.",
  },
  {
    id: "leads",
    label: "Suivre les leads",
    description: "Qualifier une opportunité et collaborer.",
  },
  {
    id: "devis",
    label: "Gérer les devis",
    description: "Créer, envoyer et suivre une proposition.",
  },
  {
    id: "agenda",
    label: "Agenda & relances",
    description: "Préparer les rendez-vous et valider les relances.",
  },
  {
    id: "repere",
    label: "Repères rapides",
    description: "Adopter la bonne routine et savoir vers qui se tourner.",
  },
];

export const helpArticles: HelpArticle[] = [
  {
    id: "prise-en-main",
    categoryId: "demarrer",
    title: "Prendre en main votre espace commercial",
    summary: "Sélectionnez votre projet puis retrouvez les outils utiles à votre journée.",
    objective: "Arriver sur le bon projet et comprendre où chercher chaque information.",
    prerequisites: "Vous disposez de vos identifiants Monetiq Flow.",
    keywords: ["connexion", "projet", "navigation", "premiere connexion"],
    steps: [
      "Connectez-vous avec l’adresse e-mail professionnelle qui vous a été communiquée.",
      "Dans la barre latérale, vérifiez le nom affiché sous « Projet actif ».",
      "Si vous travaillez sur plusieurs projets, cliquez sur le projet puis choisissez le bon espace.",
      "Ouvrez « Mes actions » : c’est votre point de départ quotidien.",
    ],
    expected: "Vous consultez uniquement les leads, rendez-vous et devis liés au projet choisi.",
    tip: "Avant de saisir ou d’envoyer une information, vérifiez toujours le projet actif.",
    mobileNote: "Sur mobile, ouvrez d’abord la navigation pour changer de projet ou de rubrique.",
    appPath: "/commercial/dashboard",
    appLabel: "Ouvrir Mes actions",
    nextArticleId: "priorites-du-jour",
    captures: [
      {
        src: "/help-captures/prise-en-main-desktop.png",
        alt: "Capture du tableau de bord commercial montrant la navigation et le projet actif",
        label: "Capture bureau",
      },
    ],
  },
  {
    id: "priorites-du-jour",
    categoryId: "actions",
    title: "Traiter vos priorités du jour",
    summary: "Utilisez Mes actions pour savoir quoi faire maintenant et dans quel ordre.",
    objective: "Commencer la journée par les actions qui ont le plus d’impact commercial.",
    keywords: ["priorite", "retard", "mes actions", "aujourd hui", "filtre"],
    steps: [
      "Ouvrez « Mes actions » et consultez d’abord la colonne « En retard ».",
      "Traitez ensuite « À traiter maintenant », puis les actions prévues aujourd’hui.",
      "Utilisez les compteurs et filtres pour isoler les appels, devis, relances ou réponses clients.",
      "Ouvrez la carte du lead avant d’agir si vous avez besoin du contexte ou de l’historique.",
    ],
    expected: "Chaque action terminée est enregistrée et la prochaine action utile remonte dans votre file.",
    tip: "Ne déplacez pas une carte pour la ranger : confirmez toujours l’événement commercial réalisé.",
    appPath: "/commercial/dashboard",
    appLabel: "Voir Mes actions",
    nextArticleId: "traiter-un-appel",
    captures: [
      {
        src: "/help-captures/priorites-du-jour-desktop.png",
        alt: "Capture de Mes actions avec les priorités du jour et les cartes en retard",
        label: "Capture bureau",
      },
    ],
  },
  {
    id: "traiter-un-appel",
    categoryId: "actions",
    title: "Appeler un prospect et enregistrer le résultat",
    summary: "Lancez l’appel depuis l’action recommandée, puis notez un résultat fiable.",
    objective: "Faire évoluer le parcours du lead à partir d’un échange réellement effectué.",
    keywords: ["appel", "nrp", "rappel", "telephone", "resultat appel"],
    steps: [
      "Depuis Mes actions ou la fiche lead, cliquez sur l’action « Appeler ».",
      "Après l’échange, choisissez le résultat qui correspond à la situation : réponse, absence de réponse, numéro incorrect ou rappel demandé.",
      "Si le prospect demande un rappel, indiquez une date et une heure précises.",
      "Ajoutez un commentaire bref avec l’information qui aidera le prochain commercial à reprendre le dossier.",
    ],
    expected: "Le lead passe à l’étape pertinente et son prochain rappel apparaît à la bonne échéance.",
    tip: "Évitez les commentaires vagues comme « à rappeler » : notez la demande, le créneau et l’objectif du prochain échange.",
    mobileNote: "Sur mobile, vérifiez la confirmation de résultat avant de fermer la fiche du lead.",
    appPath: "/commercial/dashboard",
    appLabel: "Traiter un appel",
    nextArticleId: "suivre-un-lead",
    captures: [
      {
        src: "/help-captures/traiter-un-appel-desktop.png",
        alt: "Capture de l’action d’appel avec le résultat de l’appel et le commentaire de suivi",
        label: "Capture bureau",
      },
    ],
  },
  {
    id: "suivre-un-lead",
    categoryId: "leads",
    title: "Lire et suivre la fiche d’un lead",
    summary: "Centralisez le contexte, les interactions et le statut d’une opportunité.",
    objective: "Prendre une décision en connaissant l’historique complet du prospect.",
    keywords: ["lead", "prospect", "fiche", "historique", "pipeline", "commentaire"],
    steps: [
      "Ouvrez « Leads » ou sélectionnez une carte dans le Pipeline commercial.",
      "Vérifiez les coordonnées, la qualification, le score et le potentiel du prospect.",
      "Lisez les derniers commentaires et interactions avant de contacter le prospect.",
      "Ajoutez votre commentaire puis réalisez l’action proposée depuis la fiche.",
    ],
    expected: "La fiche explique clairement la dernière action réalisée et la prochaine étape attendue.",
    tip: "Le Pipeline indique l’étape de vente ; Mes actions indique ce que vous devez faire maintenant.",
    appPath: "/commercial/leads",
    appLabel: "Ouvrir les Leads",
    nextArticleId: "creer-et-envoyer-un-devis",
    captures: [
      {
        src: "/help-captures/suivre-un-lead-desktop.png",
        alt: "Capture de la fiche lead avec historique, commentaires et actions",
        label: "Capture bureau",
      },
    ],
  },
  {
    id: "creer-et-envoyer-un-devis",
    categoryId: "devis",
    title: "Créer et envoyer un devis",
    summary: "Préparez une proposition cohérente, vérifiez-la, puis envoyez-la au prospect.",
    objective: "Envoyer un devis complet et traçable depuis le dossier commercial.",
    prerequisites: "Le prospect et son besoin ont été qualifiés ; les éléments à chiffrer sont connus.",
    keywords: ["devis", "proposition", "envoyer", "paiement", "signature", "prix"],
    steps: [
      "Depuis l’action « Créer le devis » ou la fiche lead, démarrez une nouvelle proposition.",
      "Renseignez les lignes, quantités, prix et conditions prévus pour le prospect.",
      "Prévisualisez le document et contrôlez le destinataire, les montants et les mentions avant envoi.",
      "Envoyez le devis, puis programmez ou confirmez la prochaine action de suivi.",
    ],
    expected: "Le devis est associé au lead et son état peut ensuite être suivi dans le parcours commercial.",
    tip: "Un devis prêt mais non envoyé reste une action à traiter : ne considérez pas l’étape terminée avant la confirmation d’envoi.",
    appPath: "/commercial/devis",
    appLabel: "Ouvrir les devis",
    nextArticleId: "preparer-un-rendez-vous",
    captures: [
      {
        src: "/help-captures/creer-et-envoyer-un-devis-desktop.png",
        alt: "Capture du studio de devis avec les lignes de prestations et l’aperçu PDF",
        label: "Capture bureau",
      },
      {
        src: "/help-captures/creer-et-envoyer-un-devis-zoom.png",
        alt: "Capture rapprochée de la zone de prévisualisation et des montants du devis",
        label: "Zoom procédure",
      },
    ],
  },
  {
    id: "planifier-un-rendez-vous",
    categoryId: "agenda",
    title: "Planifier un rendez-vous",
    summary: "Créez un rendez-vous à venir avec le bon créneau, le bon contact et le bon contexte.",
    objective: "Poser un rendez-vous clair dans l’agenda pour préparer la suite du suivi commercial.",
    prerequisites: "Le lead existe déjà et vous connaissez le créneau souhaité avec le prospect.",
    keywords: ["agenda", "planification", "rdv", "rendez vous", "créneau", "visio"],
    steps: [
      "Ouvrez « Agenda » puis placez-vous sur la bonne période de travail.",
      "Cliquez sur le créneau ou l’action qui permet de créer un nouveau rendez-vous.",
      "Choisissez le type de rendez-vous adapté : découverte, commercial ou closing.",
      "Renseignez la date, l’heure, la durée, le lieu ou le canal, puis l’objectif à préparer.",
      "Vérifiez le contact associé avant d’enregistrer le rendez-vous.",
    ],
    expected: "Le rendez-vous apparaît dans l’agenda avec le bon type, le bon horaire et le bon prospect.",
    tip: "Ajoutez toujours l’objectif du rendez-vous : cela aide à préparer l’échange et à reprendre le dossier plus vite.",
    mobileNote: "Sur mobile, gardez surtout l’horaire et le type de rendez-vous ; les détails peuvent être complétés plus tard.",
    appPath: "/commercial/agenda",
    appLabel: "Ouvrir l’agenda",
    nextArticleId: "preparer-un-rendez-vous",
    captures: [
      {
        src: "/help-captures/plannification_rendez_vous.png",
        alt: "Capture de la fenêtre de planification d’un rendez-vous avec le créneau, le type et l’objectif",
        label: "Capture bureau",
      },
    ],
  },
  {
    id: "preparer-un-rendez-vous",
    categoryId: "agenda",
    title: "Préparer et mettre à jour un rendez-vous",
    summary: "Retrouvez les rendez-vous à venir et consignez leur résultat dès la fin de l’échange.",
    objective: "Ne manquer aucune préparation et maintenir un agenda fiable pour l’équipe.",
    keywords: ["agenda", "rendez vous", "rdv", "planning", "reporter"],
    steps: [
      "Ouvrez « Agenda » et choisissez la vue qui vous convient : jour, semaine, mois ou planning.",
      "Ouvrez le rendez-vous pour relire son contexte, le contact et le créneau.",
      "Si le rendez-vous change, mettez à jour sa date, son heure ou son statut dès que l’information est confirmée.",
      "Après l’échange, consignez le résultat dans la fiche du lead et réalisez la prochaine action proposée.",
    ],
    expected: "L’agenda montre les rendez-vous réellement à préparer et le lead conserve la suite donnée à l’échange.",
    tip: "Un rendez-vous reporté doit toujours recevoir un nouveau créneau : évitez de le laisser sans date.",
    appPath: "/commercial/agenda",
    appLabel: "Ouvrir l’agenda",
    nextArticleId: "valider-une-relance",
    captures: [
      {
        src: "/help-captures/preparer-un-rendez-vous-desktop.png",
        alt: "Capture de l’agenda avec les rendez-vous à venir et la vue semaine",
        label: "Capture bureau",
      },
    ],
  },
  {
    id: "valider-une-relance",
    categoryId: "agenda",
    title: "Valider, reporter ou arrêter une relance",
    summary: "Les relances restent sous contrôle humain avant l’envoi au prospect.",
    objective: "Envoyer une relance pertinente, au bon moment et avec le bon contenu.",
    keywords: ["relance", "email", "valider", "reporter", "ignorer", "automatisation"],
    steps: [
      "Ouvrez « Relances » et commencez par l’onglet « À valider ».",
      "Lisez le contexte du lead, le devis concerné et la date de la prochaine échéance.",
      "Choisissez « Préparer et valider » pour relire puis envoyer, « Reporter » pour proposer un nouveau créneau, ou « Ignorer » si la relance n’est plus pertinente.",
      "Si vous ignorez une relance, indiquez toujours le motif demandé.",
    ],
    expected: "L’historique précise si la relance a été envoyée, reportée ou arrêtée, et pourquoi.",
    tip: "Une réponse client non traitée est prioritaire sur une relance programmée : consultez d’abord Mes actions.",
    appPath: "/commercial/automations",
    appLabel: "Ouvrir les relances",
    nextArticleId: "routine-quotidienne",
    captures: [
      {
        src: "/help-captures/valider-une-relance-desktop.png",
        alt: "Capture de la file de relances avec les actions de validation, report et suppression",
        label: "Capture bureau",
      },
    ],
  },
  {
    id: "routine-quotidienne",
    categoryId: "repere",
    title: "Suivre votre routine commerciale quotidienne",
    summary: "Une routine simple pour garder le Pipeline propre et ne laisser aucune opportunité sans suite.",
    objective: "Terminer la journée avec des prochaines actions datées et compréhensibles par l’équipe.",
    keywords: ["routine", "journee", "checklist", "erreur", "aide", "support"],
    steps: [
      "Le matin : traitez les retards puis les actions à faire maintenant.",
      "Pendant la journée : enregistrez le résultat de chaque appel, rendez-vous, devis ou relance au moment où il est réalisé.",
      "Avant de quitter l’outil : vérifiez que les rappels importants ont une date et une heure.",
      "En cas de doute ou de blocage, conservez le contexte dans un commentaire et contactez votre responsable commercial.",
    ],
    expected: "Aucun lead actif ne reste sans prochaine action compréhensible ou sans responsable identifié.",
    tip: "N’utilisez jamais de données client réelles dans un espace de démonstration ou une capture destinée à la formation.",
    captures: [
      {
        src: "/help-captures/routine-quotidienne-desktop.png",
        alt: "Capture de la checklist quotidienne commerciale",
        label: "Capture bureau",
      },
    ],
  },
  {
    id: "annexe-responsable",
    categoryId: "repere",
    title: "Annexe responsable : outils et modèles",
    summary: "Ressource de référence pour les responsables qui administrent les modèles et la messagerie.",
    objective: "Savoir quand orienter une demande vers la personne qui possède les droits de configuration.",
    prerequisites: "Réservé aux responsables autorisés à administrer les réglages commerciaux.",
    keywords: ["gmail", "modele email", "modele devis", "parametres", "responsable"],
    steps: [
      "Pour connecter ou vérifier une boîte Gmail, ouvrez Paramètres puis « Messagerie ».",
      "Pour créer ou corriger un modèle d’e-mail, utilisez « Modèles d’e-mails ».",
      "Pour modifier l’apparence ou le contenu d’un devis, utilisez « Modèles de devis ».",
      "Informez les commerciaux concernés après toute modification qui change le message ou le document envoyé aux prospects.",
    ],
    expected: "Les réglages avancés sont confiés à une personne identifiée et les commerciaux utilisent des modèles validés.",
    tip: "Les modifications de modèle ont un impact sur les futurs envois ; effectuez toujours une vérification avant de les diffuser.",
    appPath: "/commercial/settings/quotes",
    appLabel: "Ouvrir les paramètres",
    captures: [
      {
        src: "/help-captures/annexe-responsable-desktop.png",
        alt: "Capture des réglages commerciaux avec modèles de devis et de mail",
        label: "Capture bureau",
      },
    ],
    isManagerResource: true,
  },
];

export function getHelpArticle(id: string | null) {
  return helpArticles.find((article) => article.id === id) ?? null;
}
