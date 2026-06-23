import type React from "react";
import { useEffect, useState } from "react";
import { RolesService, type Role } from "../../services/rolesService";

export const RoleTable: React.FC = () => {
    const [roles, setRoles] = useState<Role[]>([]);
    const [loading, setLoading] = useState<boolean>(true)

    useEffect(() => {
        RolesService.getRoles()
        .then((data) => setRoles(data))
        .catch((err) => console.error("Erreur de chargement", err))
        .finally(() => setLoading(false))
    }, [])

    if (loading) return <p>Chargement des roles</p>

    return(
        <div style={{ overflowX: 'auto', padding: '20px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                    <tr style={{ backgroundColor: '#f2f2f2', borderBottom: '2px solid #ddd' }}>
                        <th style={cellStyle}>ID</th>
                        <th style={cellStyle}>Désignation</th>
                    </tr>
                </thead>
                <tbody>
                    {roles.map((role) => (
                        <tr key={role.id} style={{ borderBottom: '1px solid #ddd' }}>
                            <td style={cellStyle}>{role.id}</td>
                            <td style={cellStyle}>{role.roleName}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}

const cellStyle = {
  padding: '12px',
  border: '1px solid #ddd',
};