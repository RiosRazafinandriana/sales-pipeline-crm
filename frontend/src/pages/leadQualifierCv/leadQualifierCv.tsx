import React, { useEffect, useState } from 'react';
import { LeadQualifierCvService, type LeadQualifierCv } from '../../services/LeadQualifierCvService';
import { useAuth } from '../../context/AuthContext';

export const LeadTable: React.FC = () => {
  const [leads, setLeads] = useState<LeadQualifierCv[]>([]);
  const [leadsLoading, setLeadsLoading] = useState<boolean>(true);
  const { role, loading: authLoading } = useAuth();

  const isResp = role === 'responsable';

  useEffect(() => {
    LeadQualifierCvService.getLeads()
      .then((data) => setLeads(data))
      .catch((err) => console.error("Erreur de chargement", err))
      .finally(() => setLeadsLoading(false));
  }, []);

  if (authLoading || leadsLoading) return <p>Chargement des leads...</p>;

  return (
    <div style={{ overflowX: 'auto', padding: '20px' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
        <thead>
          <tr style={{ backgroundColor: '#f2f2f2', borderBottom: '2px solid #ddd' }}>
            <th style={cellStyle}>ID</th>
            <th style={cellStyle}>Date</th>
            <th style={cellStyle}>Nom Complet</th>
            <th style={cellStyle}>Email</th>
            <th style={cellStyle}>Téléphone</th>
            <th style={cellStyle}>Status</th>
            <th style={cellStyle}>Nb Personnes</th>
            <th style={cellStyle}>Durée</th>
            <th style={cellStyle}>Quand ?</th>
            <th style={cellStyle}>Devis Envoyé</th>
            {/* Remplacement ici : On met null explicitement au lieu de court-circuiter avec && */}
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
              <td style={cellStyle}>{lead.lead_status}</td>
              <td style={cellStyle}>{lead["pour_combien_de_personne_est_le_séjour_?"] || '-'}</td>
              <td style={cellStyle}>{lead["quel_sera_la_durée_du_séjour_?"] || '-'}</td>
              <td style={cellStyle}>{lead["dans_combien_de_temps_souhaitez_vous_partir_?"] || '-'}</td>
              <td style={cellStyle}>{lead.Devis_envoyer ? 'Oui' : 'Non'}</td>
              {/* Remplacement ici aussi pour le tbody */}
              {!isResp ? (
                <td style={cellStyle}>
                  <button>Relancer maintenant</button>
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