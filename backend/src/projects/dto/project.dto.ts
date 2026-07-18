export interface ProjectRecord {
  id: string;
  account_id: string;
  project_name: string;
  project_slug: string;
  status: string;
}

export class ProjectDto {
  id: string;
  name: string;
  slug: string;
  status: string;

  constructor(project: ProjectRecord) {
    this.id = project.id;
    this.name = project.project_name;
    this.slug = project.project_slug;
    this.status = project.status;
  }
}
