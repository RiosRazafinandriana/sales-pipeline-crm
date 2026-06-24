import axios from 'axios'

export interface Role {
    id: number;
    roleName: string;
}

interface ApiResponse {
    success: boolean;
    data: Role[];
}

const API_BASE_URL = 'http://127.0.0.1:3000/api'

export const RolesService = {
    getRoles: async (): Promise<Role[]> => {
    try {
      const response = await axios.get<ApiResponse>(`${API_BASE_URL}/roles/`);

      return response.data.data; 
    } catch (error) {
      console.error("Erreur lors de la récupération des roles:", error);
      throw error;
    }
  }
}