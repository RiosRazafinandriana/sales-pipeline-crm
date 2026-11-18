import { LeadCaptureRepository } from './lead-capture.repository';

describe('LeadCaptureRepository', () => {
  it('résout un projet actif et sa configuration de champs', async () => {
    const maybeSingle = jest.fn().mockResolvedValue({
      data: {
        id: 'project-id',
        custom_fields: { destination: '', voyageurs: null },
      },
      error: null,
    });
    const statusEq = jest.fn().mockReturnValue({ maybeSingle });
    const slugEq = jest.fn().mockReturnValue({ eq: statusEq });
    const select = jest.fn().mockReturnValue({ eq: slugEq });
    const supabase = {
      from: jest.fn().mockReturnValue({ select }),
    };
    const repository = new LeadCaptureRepository(supabase as never);

    await expect(repository.findActiveProjectBySlug('cvm')).resolves.toEqual({
      id: 'project-id',
      customFields: { destination: '', voyageurs: null },
    });
    expect(supabase.from).toHaveBeenCalledWith('projects');
    expect(select).toHaveBeenCalledWith('id, custom_fields');
    expect(slugEq).toHaveBeenCalledWith('project_slug', 'cvm');
    expect(statusEq).toHaveBeenCalledWith('status', 'active');
  });

  it('insère le contrat métier minimal et retourne le lead créé', async () => {
    const single = jest.fn().mockResolvedValue({
      data: { id: 'lead-id' },
      error: null,
    });
    const select = jest.fn().mockReturnValue({ single });
    const insert = jest.fn().mockReturnValue({ select });
    const supabase = {
      from: jest.fn().mockReturnValue({ insert }),
    };
    const repository = new LeadCaptureRepository(supabase as never);

    await expect(
      repository.create({
        projectId: 'project-id',
        source: 'landing-page',
        fullName: 'Ada Lovelace',
        email: 'ada@example.com',
        phone: '+261 34 00 000 00',
        scoring: 72,
        qualificationLead: 'chaud',
        customFields: { destination: 'Madagascar', voyageurs: 4 },
      }),
    ).resolves.toBe('lead-id');

    expect(supabase.from).toHaveBeenCalledWith('qualified_leads');
    expect(insert).toHaveBeenCalledWith({
      project_id: 'project-id',
      source: 'landing-page',
      full_name: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '+261 34 00 000 00',
      scoring: 72,
      qualification_lead: 'chaud',
      custom_fields_value: { destination: 'Madagascar', voyageurs: 4 },
    });
    expect(select).toHaveBeenCalledWith('id');
  });
});
