import React, { useEffect, useState } from 'react';
import { LeadQualifierCvService, type LeadQualifierCv } from '../../services/LeadQualifierCvService';
import { useAuth } from '../../context/AuthContext';
import styles from './leadQualifierCv.module.css'; // Importation du même fichier de styles

const statusClass: Record<string, string> = {
  nouveau: styles.statusNew,
  qualifié: styles.statusQualified,
  'en attente': styles.statusPending,
};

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

  if (authLoading || leadsLoading) {
    return (
      <div className={styles.page}>
        <p className={styles.loading}>Chargement des leads...</p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h3 className={styles.pageTitle}>Leads qualifiés</h3>
          <p className={styles.pageSub}>Tous les leads qualifiés</p>
        </div>
        <span className={styles.countBadge}>{leads.length} leads</span>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Nom Complet</th>
              <th>Email</th>
              <th>Téléphone</th>
              <th>Status</th>
              <th>Nb Personnes</th>
              <th>Durée</th>
              <th>Quand ?</th>
              <th>Qualification</th>
              <th>Plateforme</th>
              <th>Devis Envoyé</th>
              {!isResp && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => {
              const statusKey = lead.lead_status?.toLowerCase() ?? '';
              return (
                <tr key={`${lead.id}-${lead.email}`}>
                  <td>{lead.full_name || '-'}</td>
                  <td className={styles.muted}>{lead.email}</td>
                  <td className={styles.muted}>{lead.phone || '-'}</td>
                  <td>
                    <span className={`${styles.statusBadge} ${statusClass[statusKey] ?? ''}`}>
                      {lead.lead_status}
                    </span>
                  </td>
                  <td className={styles.muted}>{lead["pour_combien_de_personne_est_le_séjour_?"] || '-'}</td>
                  <td className={styles.muted}>{lead["quel_sera_la_durée_du_séjour_?"] || '-'}</td>
                  <td className={styles.muted}>{lead["dans_combien_de_temps_souhaitez_vous_partir_?"] || '-'}</td>
                  <td className={styles.muted}>{lead.qualification_lead}</td>
                  <td className={styles.muted}>{lead.platform}</td>
                  <td>
                    {/* Utilisation d'un badge ou style simple pour la cohérence textuelle */}
                    {lead.Devis_envoyer ? 'Oui' : 'Non'}
                  </td>
                  {!isResp && (
                    <td>
                      <button className={styles.qualifyBtn}>Relancer maintenant</button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};