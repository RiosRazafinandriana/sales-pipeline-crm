import { AlertCircle, ArrowRight, Check, LoaderCircle, Plus, Settings2, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useProject } from "@/app/providers/useProject";
import {
  useFollowUpPolicy,
  useSaveFollowUpPolicy,
} from "@/features/follow-ups/api/follow-ups.queries";
import type { FollowUpPolicy } from "@/features/follow-ups/model/follow-up.types";
import styles from "./FollowUpPolicyPage.module.css";

const TIMEZONES = [
  "Europe/Paris",
  "Indian/Antananarivo",
  "Europe/London",
  "America/New_York",
  "America/Montreal",
  "Asia/Dubai",
];

const EMPTY_POLICY: Pick<
  FollowUpPolicy,
  "isActive" | "sendTime" | "timezone" | "steps"
> = {
  isActive: false,
  sendTime: "09:00",
  timezone: "Europe/Paris",
  steps: [],
};

function errorMessage(error: unknown, fallback: string) {
  if (
    error &&
    typeof error === "object" &&
    "response" in error &&
    error.response &&
    typeof error.response === "object" &&
    "data" in error.response
  ) {
    const data = error.response.data as { message?: string; error?: string };
    return data.message ?? data.error ?? fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

function PolicySkeleton() {
  return (
    <section
      className={`${styles.policyPanel} ${styles.skeletonPanel}`}
      aria-busy="true"
      aria-live="polite"
    >
      <span className={styles.visuallyHidden}>Chargement du plan de relance…</span>

      <header className={styles.skeletonHeader} aria-hidden="true">
        <span className={`${styles.skeletonBlock} ${styles.skeletonIcon}`} />
        <div className={styles.skeletonHeading}>
          <span className={`${styles.skeletonBlock} ${styles.skeletonEyebrow}`} />
          <span className={`${styles.skeletonBlock} ${styles.skeletonTitle}`} />
        </div>
        <span className={`${styles.skeletonBlock} ${styles.skeletonToggle}`} />
      </header>

      <div className={styles.skeletonNotice} aria-hidden="true">
        <span className={`${styles.skeletonBlock} ${styles.skeletonNoticeTitle}`} />
        <span className={`${styles.skeletonBlock} ${styles.skeletonNoticeText}`} />
      </div>

      <div className={styles.skeletonFields} aria-hidden="true">
        {[0, 1].map((field) => (
          <div className={styles.skeletonField} key={field}>
            <span className={`${styles.skeletonBlock} ${styles.skeletonLabel}`} />
            <span className={`${styles.skeletonBlock} ${styles.skeletonInput}`} />
          </div>
        ))}
      </div>

      <div className={styles.skeletonSequenceHeader} aria-hidden="true">
        <div>
          <span className={`${styles.skeletonBlock} ${styles.skeletonSequenceTitle}`} />
          <span className={`${styles.skeletonBlock} ${styles.skeletonSequenceText}`} />
        </div>
        <span className={`${styles.skeletonBlock} ${styles.skeletonButton}`} />
      </div>

      <div className={styles.skeletonSteps} aria-hidden="true">
        {[0, 1, 2].map((step) => (
          <div className={styles.skeletonStep} key={step}>
            <span className={`${styles.skeletonBlock} ${styles.skeletonStepIndex}`} />
            <span className={`${styles.skeletonBlock} ${styles.skeletonStepName}`} />
            <span className={`${styles.skeletonBlock} ${styles.skeletonStepDelay}`} />
            <span className={`${styles.skeletonBlock} ${styles.skeletonStepAction}`} />
          </div>
        ))}
      </div>

      <footer className={styles.skeletonFooter} aria-hidden="true">
        <span className={`${styles.skeletonBlock} ${styles.skeletonFooterText}`} />
        <span className={`${styles.skeletonBlock} ${styles.skeletonSave}`} />
      </footer>
    </section>
  );
}

function PolicyEditor({ projectId }: { projectId: string }) {
  const policy = useFollowUpPolicy(projectId);
  const save = useSaveFollowUpPolicy(projectId);
  const [draft, setDraft] = useState(EMPTY_POLICY);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!policy.data) return;
    let cancelled = false;
    const nextDraft = {
      isActive: policy.data.isActive,
      sendTime: policy.data.sendTime,
      timezone: policy.data.timezone,
      steps: policy.data.steps,
    };
    queueMicrotask(() => {
      if (!cancelled) setDraft(nextDraft);
    });
    return () => {
      cancelled = true;
    };
  }, [policy.data]);

  const updateStep = (
    index: number,
    patch: { label?: string; delayDays?: number },
  ) => {
    setSaved(false);
    setDraft((current) => ({
      ...current,
      steps: current.steps.map((step, stepIndex) =>
        stepIndex === index ? { ...step, ...patch } : step,
      ),
    }));
  };

  const addStep = () => {
    const delayDays = (draft.steps.at(-1)?.delayDays ?? 0) + 1;
    setDraft((current) => ({
      ...current,
      steps: [
        ...current.steps,
        {
          position: current.steps.length + 1,
          delayDays,
          label: `Relance ${current.steps.length + 1}`,
        },
      ],
    }));
    setSaved(false);
  };

  const submit = async () => {
    const steps = [...draft.steps]
      .sort((left, right) => left.delayDays - right.delayDays)
      .map((step) => ({ delayDays: step.delayDays, label: step.label }));
    await save.mutateAsync({ ...draft, steps });
    setSaved(true);
  };

  return (
    <section className={styles.page}>
      <header className={styles.hero}>
        <div>
          <span className={styles.heroEyebrow}>Plan de relance</span>
          <h1>Configurez les rappels de votre projet</h1>
          <p>
            Le plan s’applique au projet actif et pilote les relances
            semi-automatiques après l’envoi des devis.
          </p>
        </div>
      </header>

      {policy.isLoading ? (
        <PolicySkeleton />
      ) : (
      <section className={styles.policyPanel}>
        <header className={styles.panelHeader}>
          <div className={styles.panelIcon}><Settings2 size={18} /></div>
          <div>
            <span>Configuration du plan</span>
            <h2>Séquence de relance</h2>
          </div>
          <label className={styles.switchLabel}>
            <input
              type="checkbox"
              checked={draft.isActive}
              onChange={(event) => {
                setDraft((current) => ({ ...current, isActive: event.target.checked }));
                setSaved(false);
              }}
            />
            <span className={styles.switchTrack}><span /></span>
            {draft.isActive ? "Active" : "En pause"}
          </label>
        </header>

        <div className={styles.policyNotice}>
          <div>
            <strong>Validation humaine obligatoire</strong>
            <span>Le système prépare l’échéance. Aucun e-mail ne part seul.</span>
          </div>
        </div>

        <div className={styles.scheduleFields}>
          <label>
            <span>Heure de préparation</span>
            <input
              type="time"
              value={draft.sendTime}
              onChange={(event) => {
                setDraft((current) => ({ ...current, sendTime: event.target.value }));
                setSaved(false);
              }}
            />
          </label>
          <label>
            <span>Fuseau horaire</span>
            <select
              value={draft.timezone}
              onChange={(event) => {
                setDraft((current) => ({ ...current, timezone: event.target.value }));
                setSaved(false);
              }}
            >
              {TIMEZONES.map((timezone) => (
                <option key={timezone} value={timezone}>{timezone}</option>
              ))}
            </select>
          </label>
        </div>

        <div className={styles.sequenceHeader}>
          <div>
            <span>Chronologie après l’envoi du devis</span>
            <small>Les délais sont entièrement personnalisables.</small>
          </div>
          <button type="button" onClick={addStep}><Plus size={15} /> Ajouter</button>
        </div>

        <div className={styles.steps}>
          {draft.steps.map((step, index) => (
            <div className={styles.step} key={step.id ?? `new-${index}`}>
              <span className={styles.stepIndex}>{index + 1}</span>
              <label>
                <span>Nom de l’étape</span>
                <input
                  value={step.label}
                  maxLength={80}
                  onChange={(event) => updateStep(index, { label: event.target.value })}
                />
              </label>
              <ArrowRight size={15} className={styles.stepArrow} />
              <label className={styles.dayField}>
                <span>Délai</span>
                <div>
                  <b>J +</b>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={step.delayDays}
                    onChange={(event) =>
                      updateStep(index, { delayDays: Number(event.target.value) })
                    }
                  />
                </div>
              </label>
              <button
                className={styles.deleteStep}
                type="button"
                aria-label={`Supprimer ${step.label}`}
                onClick={() => {
                  setDraft((current) => ({
                    ...current,
                    steps: current.steps.filter((_, itemIndex) => itemIndex !== index),
                  }));
                  setSaved(false);
                }}
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          {draft.steps.length === 0 && (
            <button className={styles.emptySequence} type="button" onClick={addStep}>
              <span><Plus size={20} /></span>
              <strong>Construire ma première séquence</strong>
              <small>Ajoutez librement votre première échéance.</small>
            </button>
          )}
        </div>

        {(save.error || policy.error) && (
          <div className={styles.inlineError}>
            <AlertCircle size={16} />
            {errorMessage(save.error ?? policy.error, "Le plan n’a pas pu être enregistré.")}
          </div>
        )}

        <footer className={styles.policyFooter}>
          <span>
            {saved ? <><Check size={14} /> Plan enregistré</> : "Les nouvelles règles recalculent les relances non envoyées."}
          </span>
          <button
            type="button"
            disabled={save.isPending || (draft.isActive && draft.steps.length === 0)}
            onClick={() => void submit()}
          >
            {save.isPending ? <LoaderCircle className={styles.spin} size={16} /> : <Check size={16} />}
            Enregistrer le plan
          </button>
        </footer>
      </section>
      )}
    </section>
  );
}

export default function FollowUpPolicyPage() {
  const { currentProject } = useProject();

  if (!currentProject) return null;

  return <PolicyEditor projectId={currentProject.id} />;
}
