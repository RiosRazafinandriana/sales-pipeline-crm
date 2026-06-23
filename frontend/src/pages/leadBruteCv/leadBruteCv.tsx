import React, { useEffect, useState } from 'react';
import { LeadCvBruteService, type LeadCvBrute } from '../../services/LeadsBruteCvService';
import { useAuth } from '../../context/AuthContext';

export const LeadCvBruteTable: React.FC = () => {
  const [leads, setLeads] = useState<LeadCvBrute[]>([]);
  const [leadsLoading, setLeadsLoading] = useState<boolean>(true);
  const { role, loading: authLoading } = useAuth();

  const isResp = role === 'responsable';

  useEffect(() => {
    LeadCvBruteService.getLeads()
      .then((data) => setLeads(data))
      .catch((err) => console.error("Erreur de chargement des leads bruts", err))
      .finally(() => setLeadsLoading(false));
  }, []);

  if (authLoading || leadsLoading) return <p>Chargement des leads bruts...</p>;

  return (
    <div style={{ overflowX: 'auto', padding: '20px' }}>
        <h3>Leads bruts</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
        <thead>
          <tr style={{ backgroundColor: '#f2f2f2', borderBottom: '2px solid #ddd' }}>
            <th style={cellStyle}>ID</th>
            <th style={cellStyle}>Date</th>
            <th style={cellStyle}>Nom Complet</th>
            <th style={cellStyle}>Email</th>
            <th style={cellStyle}>Téléphone</th>
            <th style={cellStyle}>Plateforme</th>
            <th style={cellStyle}>Campagne</th>
            <th style={cellStyle}>Status</th>
            <th style={cellStyle}>Nb Personnes</th>
            <th style={cellStyle}>Durée</th>
            <th style={cellStyle}>Quand ?</th>
            {!isResp ? <th style={cellStyle}>Actions</th> : null}
          </tr>
        </thead>
        <tbody>
          {leads.map((lead) => (
            <tr key={`${lead.id}-${lead.email}`} style={{ borderBottom: '1px solid #ddd' }}>
              <td style={cellStyle}>{lead.id}</td>
              <td style={cellStyle}>{new Date(lead.created_time).toLocaleDateString()}</td>
              <td style={cellStyle}>{lead.full_name || '-'}</td>
              <td style={cellStyle}>{lead.email}</td>
              <td style={cellStyle}>{lead.phone || '-'}</td>
              <td style={cellStyle}>{lead.platform ? lead.platform.toUpperCase() : '-'}</td>
              <td style={cellStyle}>{lead.campaign_name || '-'}</td>
              <td style={cellStyle}>{lead.lead_status}</td>
              {/* Attention à l'espace avant le point d'interrogation conforme à votre interface */}
              <td style={cellStyle}>{lead["pour_combien_de_personne_est_le_séjour_?"] || '-'}</td>
              <td style={cellStyle}>{lead["quel_sera_la_durée_du_séjour_?"] || '-'}</td>
              <td style={cellStyle}>{lead["dans_combien_de_temps_souhaitez_vous_partir_?"] || '-'}</td>
              {!isResp ? (
                <td style={cellStyle}>
                  <button>Qualifier le lead</button>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const cellStyle = {
  padding: '12px',
  border: '1px solid #ddd',
};