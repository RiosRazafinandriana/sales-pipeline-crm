import type {
  CommercialLead,
  LeadStatus,
} from "./commercialDashboard.types";
import { resolveStage } from "./commercialDashboard.constants";

function relativeDate(days: number, hours = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hours, 0, 0, 0);
  return date.toISOString();
}

function mockLead(
  input: Pick<
    CommercialLead,
    | "id"
    | "company"
    | "leadStatus"
    | "score"
    | "phone"
    | "email"
    | "source"
  > &
    Partial<CommercialLead>,
): CommercialLead {
  const status = input.leadStatus as LeadStatus;

  return {
    id: input.id,
    leadStatus: status,
    company: input.company,
    createdAt: input.createdAt ?? relativeDate(-4),
    description:
      input.description ?? "Projet commercial à qualifier avec le prospect.",
    email: input.email,
    phone: input.phone,
    country: input.country ?? "France",
    countryCode: input.countryCode ?? "FR",
    source: input.source,
    action: input.action ?? "",
    score: input.score,
    callCount: input.callCount ?? 0,
    messageCount: input.messageCount ?? 0,
    appointmentAt: input.appointmentAt,
    hasCallSummary: input.hasCallSummary ?? false,
    hasCallRecording: input.hasCallRecording ?? false,
    isPriority: input.isPriority ?? input.score >= 80,
    priority:
      input.priority ??
      (input.score >= 80 ? "Haute" : input.score >= 55 ? "Moyenne" : "Basse"),
    owner: input.owner ?? "Alexandre Moreau",
    stage: input.stage ?? resolveStage(status) ?? "to-contact",
    comments: input.comments ?? [],
    treatment: input.treatment,
    responseLabel: input.responseLabel,
    overdue: input.overdue,
    dueToday: input.dueToday,
    noRecentActivity: input.noRecentActivity,
    quote: input.quote,
    customFields: input.customFields ?? {},
  };
}

export function getCommercialDashboardMockLeads(): CommercialLead[] {
  return [
    mockLead({
      id: "qa-lead-sophie",
      company: "Sophie Martin",
      leadStatus: "devis_a_envoyer",
      score: 92,
      phone: "+33 6 18 42 75 90",
      email: "sophie.martin@example.com",
      source: "Site web",
      quote: {
        id: "qa-quote-42",
        number: "DEV-2026-0042",
        status: "brouillon",
        amountTtc: 4850,
        currency: "EUR",
        documentUrl: "/mock/dev-2026-0042.pdf",
        fileName: "DEV-2026-0042.pdf",
        createdAt: relativeDate(-1),
      },
      customFields: { destination: "Voyage Madagascar" },
    }),
    mockLead({
      id: "qa-lead-jean",
      company: "Jean Rakoto",
      leadStatus: "a_recontacter",
      score: 76,
      phone: "+261 34 12 345 67",
      email: "jean.rakoto@example.com",
      source: "Recommandation",
      appointmentAt: relativeDate(0, new Date().getHours() + 2),
      callCount: 2,
      customFields: {
        destination: "Séjour Nosy Be",
        statut_communication: "nrp",
        nrp_attempts: 3,
        nrp_max_attempts: 5,
      },
    }),
    mockLead({
      id: "qa-lead-marie",
      company: "Marie Dupont",
      leadStatus: "a_relancer",
      score: 84,
      phone: "+33 7 25 61 09 38",
      email: "marie.dupont@example.com",
      source: "Salon",
      quote: {
        id: "qa-quote-49",
        number: "DEV-2026-0049",
        status: "envoyé",
        amountTtc: 2300,
        currency: "EUR",
        documentUrl: "/mock/dev-2026-0049.pdf",
        fileName: "DEV-2026-0049.pdf",
        createdAt: relativeDate(-4),
      },
      customFields: {
        projet: "Accompagnement premium",
        type_relance: "J+3",
      },
      comments: [
        {
          id: "qa-comment-marie-1",
          authorId: "qa-commercial-2",
          authorName: "Sarah Benali",
          content:
            "La cliente préfère être contactée en fin de matinée. Elle souhaite vérifier les modalités de paiement.",
          createdAt: relativeDate(-1, 11),
        },
      ],
    }),
    mockLead({
      id: "qa-lead-lucas",
      company: "Lucas Bernard",
      leadStatus: "a_repondu",
      score: 88,
      phone: "+33 6 44 90 12 08",
      email: "lucas.bernard@example.com",
      source: "LinkedIn",
      quote: {
        id: "qa-quote-51",
        number: "DEV-2026-0051",
        status: "envoyé",
        amountTtc: 7200,
        currency: "EUR",
        documentUrl: "/mock/dev-2026-0051.pdf",
        fileName: "DEV-2026-0051.pdf",
        createdAt: relativeDate(-2),
      },
      customFields: { projet: "Déploiement multi-sites" },
      comments: [
        {
          id: "qa-comment-lucas-1",
          authorId: "qa-commercial",
          authorName: "Alexandre Moreau",
          content:
            "Le décideur est disponible cette semaine pour finaliser les derniers points.",
          createdAt: relativeDate(0, 9),
        },
        {
          id: "qa-comment-lucas-2",
          authorId: "qa-commercial-2",
          authorName: "Sarah Benali",
          content: "Réponse reçue, le budget est confirmé.",
          createdAt: relativeDate(0, 10),
        },
      ],
    }),
    mockLead({
      id: "qa-lead-ines",
      company: "Inès Laurent",
      leadStatus: "nouveau",
      score: 91,
      phone: "+33 6 73 82 19 04",
      email: "ines.laurent@example.com",
      source: "Campagne Meta",
      createdAt: relativeDate(0),
      customFields: { type_de_service: "Audit commercial" },
    }),
    mockLead({
      id: "qa-lead-antoine",
      company: "Antoine Robert",
      leadStatus: "en_qualification",
      score: 67,
      phone: "+33 7 81 22 53 61",
      email: "antoine.robert@example.com",
      source: "Google Ads",
      customFields: { projet: "Refonte du processus de vente" },
      treatment: {
        userId: "qa-commercial-2",
        userName: "Sarah Benali",
        startedAt: relativeDate(0, 8),
      },
    }),
    mockLead({
      id: "qa-lead-clara",
      company: "Clara Fontaine",
      leadStatus: "devis_a_envoyer",
      score: 72,
      phone: "+33 6 10 35 89 40",
      email: "clara.fontaine@example.com",
      source: "Site web",
      quote: {
        id: "qa-quote-56",
        number: "DEV-2026-0056",
        status: "brouillon",
        amountTtc: 3680,
        currency: "EUR",
        documentUrl: "",
        fileName: "DEV-2026-0056.pdf",
        createdAt: relativeDate(0),
      },
      customFields: { projet: "Formation équipe commerciale" },
    }),
    mockLead({
      id: "qa-lead-nora",
      company: "Nora Diallo",
      leadStatus: "a_recontacter",
      score: 58,
      phone: "",
      email: "nora.diallo@example.com",
      source: "Partenaire",
      customFields: {
        projet: "Conseil acquisition",
        statut_communication: "non_attribué",
      },
    }),
    mockLead({
      id: "qa-lead-hugo",
      company: "Hugo Petit",
      leadStatus: "en_qualification",
      score: 79,
      phone: "+33 6 91 14 62 05",
      email: "hugo.petit@example.com",
      source: "Recommandation",
      appointmentAt: relativeDate(1, 14),
      customFields: {
        projet: "RDV closing",
        prochaine_action: "RDV de cadrage",
        type_rdv: "rdv_closing",
      },
    }),
    mockLead({
      id: "qa-lead-emma",
      company: "Emma Garcia",
      leadStatus: "devis_envoyé",
      score: 64,
      phone: "+33 7 16 83 42 70",
      email: "emma.garcia@example.com",
      source: "Webinaire",
      quote: {
        id: "qa-quote-58",
        number: "DEV-2026-0058",
        status: "envoyé",
        amountTtc: 5900,
        currency: "EUR",
        documentUrl: "/mock/dev-2026-0058.pdf",
        fileName: "DEV-2026-0058.pdf",
        createdAt: relativeDate(-1),
      },
      customFields: { projet: "Pilotage CRM" },
    }),
    mockLead({
      id: "qa-lead-olivier",
      company: "Olivier Mercier",
      leadStatus: "acquis",
      score: 95,
      phone: "+33 6 09 77 34 12",
      email: "olivier.mercier@example.com",
      source: "Appel entrant",
      customFields: { projet: "Contrat annuel" },
    }),
    mockLead({
      id: "qa-lead-camille",
      company: "Camille Roux",
      leadStatus: "perdu",
      score: 31,
      phone: "+33 7 54 20 18 99",
      email: "camille.roux@example.com",
      source: "Site web",
      customFields: { projet: "Mission ponctuelle" },
    }),
  ];
}
