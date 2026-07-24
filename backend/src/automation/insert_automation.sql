CREATE TABLE IF NOT EXISTS "make_automations" (
    -- Identifiants
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scenario_id VARCHAR(255) UNIQUE NOT NULL, -- L'ID du scénario sur Make (ex: 123456)
    
    -- Informations de base
    name VARCHAR(255) NOT NULL,              
    description TEXT,                       
    folder_name VARCHAR(255),               
    project_id UUID REFERENCES "projects"("id") ON DELETE CASCADE,
    -- État et Configuration
    is_active BOOLEAN DEFAULT true,          
    webhook_url TEXT,                        
    
  
    last_run_at TIMESTAMPTZ,               
    last_status VARCHAR(50),                 
    error_message TEXT,                     
	
    -- Horodatage Supabase
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);


insert into make_automations (scenario_id, name, description, project_id, is_active) 
values
 (6450015, 'Envoie mail de premier brochure', 'Envoie de brochure au nouveau lead de Celebration voayges', 'd55942e2-7122-4232-9317-830fffc53b9d', true),
 (6556331, 'Mini Qualification CVM & MLR', 'Mini qualification pour les clients de celebration voyage suite au premier formulaire remplie ', 'd55942e2-7122-4232-9317-830fffc53b9d', true),
 (6491049, 'Qualificationd des leads CVM et MLR', 'Qualification pour les clients de celebration voyage si offre choisi et dernier formulaire remplie ', 'd55942e2-7122-4232-9317-830fffc53b9d', true),
 (6358553, 'Alimentation trello new leads', 'Remplissage de la carte Trello  pour les nouveaux leads , ', 'd55942e2-7122-4232-9317-830fffc53b9d', true);
 
