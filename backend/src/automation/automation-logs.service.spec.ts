import { buildLogRows } from './automation-logs.service';

const scenario = { id: 6601459, name: 'Alimentation Monetiq_flow CVM' };

/** Exécution réelle, telle que Make la renvoie. */
const execution = {
  imtId: '1785422622562_d174b1cf548b489980e4cf3928f287ef',
  id: 'd174b1cf548b489980e4cf3928f287ef',
  type: 'auto',
  status: 1,
  timestamp: '2026-07-30T14:43:42.562Z',
  duration: 362,
  operations: 3,
  transfer: 1445,
};

describe('buildLogRows', () => {
  it('convertit une exécution en ligne insérable', () => {
    const [ligne] = buildLogRows(scenario, [execution]);

    expect(ligne).toMatchObject({
      imt_id: execution.imtId,
      execution_id: execution.id,
      scenario_id: 6601459,
      scenario_name: 'Alimentation Monetiq_flow CVM',
      status_code: 1,
      timestamp_utc: '2026-07-30T14:43:42.562Z',
      duration_ms: 362,
      operations_consumed: 3,
      transfer_bytes: 1445,
      error_details: null,
    });
  });

  /*
   * Le cas qui faisait tomber douze scénarios sur vingt-quatre : `execution_id`
   * est NOT NULL, et l'insertion se fait en un seul lot. Une entrée sans `id`
   * suffisait à faire rejeter toutes les exécutions du scénario.
   */
  it('écarte un événement de cycle de vie sans id', () => {
    const sansId = {
      imtId: '1784358229541_undefined',
      type: 'warning',
      timestamp: '2026-07-18T07:03:49.541Z',
    };

    const lignes = buildLogRows(scenario, [execution, sansId]);

    expect(lignes).toHaveLength(1);
    expect(lignes[0].execution_id).toBe(execution.id);
  });

  it('écarte une entrée sans statut, qui passerait pour une réussite', () => {
    const demarrage = {
      imtId: '1784358795448_61393054',
      id: '61393054',
      type: 'start',
      timestamp: '2026-07-18T07:13:15.448Z',
    };

    expect(buildLogRows(scenario, [demarrage])).toHaveLength(0);
  });

  it('écarte une entrée sans imtId, qui ne peut pas servir de clé d\'upsert', () => {
    const sansCle = { ...execution, imtId: '' };

    expect(buildLogRows(scenario, [sansCle])).toHaveLength(0);
  });

  it('conserve le statut d\'échec plutôt que de le normaliser', () => {
    const echec = { ...execution, imtId: 'autre', status: 3 };

    expect(buildLogRows(scenario, [echec])[0].status_code).toBe(3);
  });

  it('remplace les compteurs absents par zéro, jamais par null', () => {
    const minimal = {
      imtId: 'minimal',
      id: 'minimal-id',
      status: 1,
      timestamp: '2026-07-30T14:43:42.562Z',
    };

    expect(buildLogRows(scenario, [minimal])[0]).toMatchObject({
      duration_ms: 0,
      operations_consumed: 0,
      transfer_bytes: 0,
    });
  });
});
