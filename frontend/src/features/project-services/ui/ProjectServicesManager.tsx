import { Check, LoaderCircle, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useCreateProjectService, useDeleteProjectService, useProjectServices, useUpdateProjectService } from "../api/project-services.queries";
import type { ProjectServiceInput } from "../model/project-service.types";
import styles from "./ProjectServicesManager.module.css";

const empty: ProjectServiceInput = { name: "", description: "", unitPriceHt: 0, currency: "EUR", isActive: true };

export function ProjectServicesManager({ projectId }: { projectId: string }) {
  const query = useProjectServices(projectId);
  const create = useCreateProjectService(projectId);
  const update = useUpdateProjectService(projectId);
  const remove = useDeleteProjectService(projectId);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProjectServiceInput>(empty);
  const pending = create.isPending || update.isPending || remove.isPending;

  const submit = async () => {
    const input = { ...form, name: form.name.trim(), description: form.description.trim(), currency: form.currency.toUpperCase() };
    if (!input.name) return;
    if (editingId) await update.mutateAsync({ id: editingId, input });
    else await create.mutateAsync(input);
    setEditingId(null); setForm(empty);
  };

  return <section className={styles.manager}>
    <header><div><h2>Catalogue de prestations</h2><p>Ces prestations pourront être ajoutées en un clic dans chaque devis du projet.</p></div><span>{query.data?.length ?? 0} prestation(s)</span></header>
    <div className={styles.form}>
      <input aria-label="Nom de la prestation" placeholder="Nom de la prestation" value={form.name} onChange={(e) => setForm((v) => ({ ...v, name: e.target.value }))} />
      <input aria-label="Description" placeholder="Description facultative" value={form.description} onChange={(e) => setForm((v) => ({ ...v, description: e.target.value }))} />
      <input aria-label="Prix HT" type="number" min="0" step="0.01" value={form.unitPriceHt} onChange={(e) => setForm((v) => ({ ...v, unitPriceHt: Number(e.target.value) }))} />
      <button type="button" disabled={pending || !form.name.trim()} onClick={submit}>{pending ? <LoaderCircle size={15} /> : editingId ? <Check size={15} /> : <Plus size={15} />}{editingId ? "Valider" : "Ajouter"}</button>
      {editingId && <button type="button" className={styles.cancel} onClick={() => { setEditingId(null); setForm(empty); }}><X size={15} /></button>}
    </div>
    <div className={styles.list}>
      {query.data?.map((service) => <article key={service.id} className={!service.isActive ? styles.inactive : undefined}>
        <div><strong>{service.name}</strong><small>{service.description || "Sans description"}</small></div>
        <b>{new Intl.NumberFormat("fr-FR", { style: "currency", currency: service.currency }).format(service.unitPriceHt)}</b>
        <button type="button" title={service.isActive ? "Désactiver" : "Activer"} onClick={() => update.mutate({ id: service.id, input: { isActive: !service.isActive } })}>{service.isActive ? "Active" : "Inactive"}</button>
        <button type="button" aria-label="Modifier" onClick={() => { setEditingId(service.id); setForm({ name: service.name, description: service.description, unitPriceHt: service.unitPriceHt, currency: service.currency, isActive: service.isActive }); }}><Pencil size={14} /></button>
        <button type="button" aria-label="Supprimer" onClick={() => remove.mutate(service.id)}><Trash2 size={14} /></button>
      </article>)}
      {!query.isLoading && query.data?.length === 0 && <p className={styles.empty}>Aucune prestation enregistrée pour ce projet.</p>}
    </div>
  </section>;
}
