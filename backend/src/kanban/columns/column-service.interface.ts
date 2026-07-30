export interface IColumnService {
  process(tag_transition: string, payload?: any): Promise<{ success: boolean; }>;
}