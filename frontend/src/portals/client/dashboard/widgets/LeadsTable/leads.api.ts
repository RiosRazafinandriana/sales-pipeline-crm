import apiClient from "@/shared/api/apiClient";

export type QualifiedLeadDashboard = {
  full_name: string;
  email: string;
  scoring: number;
  qualification_lead: string;
  source: string;
  devis_id: string | null;
  montant_ttc: number | null;
  devise: string | null;
};

export type QualifiedLeadsDashboardPage = {
  data: QualifiedLeadDashboard[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

type QualifiedLeadsDashboardApiResponse = {
  success: boolean;
  data: QualifiedLeadsDashboardPage;
};

export async function getQualifiedLeadsDashboard(
  projectId: string,
  page = 1,
  limit = 10,
  search?: string,
): Promise<QualifiedLeadsDashboardPage> {
  const response = await apiClient.get<QualifiedLeadsDashboardApiResponse>(
    "/api/client/qualifiedleads/dashboard",
    {
      params: {
        projectId,
        page,
        limit,
        ...(search ? { search } : {}),
      },
    },
  );

  if (!response.data.success) {
    throw new Error("La récupération des leads qualifiés a échoué");
  }

  return response.data.data;
}
