export interface ProjectRecord {
  id: string;
  account_id: string;
  project_name: string;
  project_slug: string;
  status: string;
  calling_mode: 'ringover' | 'browser_recording';
}

export class ProjectDto {
  id: string;
  name: string;
  slug: string;
  status: string;
  callingMode: 'ringover' | 'browser_recording';

  constructor(project: ProjectRecord) {
    this.id = project.id;
    this.name = project.project_name;
    this.slug = project.project_slug;
    this.status = project.status;
    this.callingMode = project.calling_mode;
  }
}
