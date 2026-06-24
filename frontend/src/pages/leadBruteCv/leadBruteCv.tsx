// leadBruteCv.tsx
import React, { useEffect, useState } from 'react';
import { LeadCvBruteService, type LeadCvBrute } from '../../services/LeadsBruteCvService';
import { useAuth } from '../../context/AuthContext';
import styles from './leadBruteCv.module.css';

const statusClass: Record<string, string> = {
  nouveau: styles.statusNew,
  qualifié: styles.statusQualified,
  'en attente': styles.statusPending,
};

export const LeadCvBruteTable: React.FC = () => {
  const [leads, setLeads] = useState<LeadCvBrute[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const { role, loading: authLoading } = useAuth();
  const isResp = role === 'responsable';

  useEffect(() => {
    LeadCvBruteService.getLeads()
      .then(setLeads)
      .catch((err) => console.error('Erreur chargement leads bruts', err))
      .finally(() => setLeadsLoading(false));
  }, []);

  if (authLoading || leadsLoading) {
    return (
      <div className={styles.page}>
        <p className={styles.loading}>Chargement des leads bruts…</p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h3 className={styles.pageTitle}>Leads bruts</h3>
          <p className={styles.pageSub}>Tous les leads non qualifiés</p>
        </div>
        <span className={styles.countBadge}>{leads.length} leads</span>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Nom complet</th>
              <th>Email</th>
              <th>Téléphone</th>
              <th>Plateforme</th>
              <th>Campagne</th>
              <th>Statut</th>
              <th>Nb personnes</th>
              <th>Durée</th>
              <th>Quand ?</th>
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
                    <span className={styles.platformBadge}>
                      {lead.platform ? lead.platform.toUpperCase() : '-'}
                    </span>
                  </td>
                  <td className={styles.muted}>{lead.campaign_name || '-'}</td>
                  <td>
                    <span className={`${styles.statusBadge} ${statusClass[statusKey] ?? ''}`}>
                      {lead.lead_status}
                    </span>
                  </td>
                  <td className={styles.muted}>{lead['pour_combien_de_personne_est_le_séjour_?'] || '-'}</td>
                  <td className={styles.muted}>{lead['quel_sera_la_durée_du_séjour_?'] || '-'}</td>
                  <td className={styles.muted}>{lead['dans_combien_de_temps_souhaitez_vous_partir_?'] || '-'}</td>
                  {!isResp && (
                    <td>
                      <button className={styles.qualifyBtn}>Qualifier le lead</button>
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