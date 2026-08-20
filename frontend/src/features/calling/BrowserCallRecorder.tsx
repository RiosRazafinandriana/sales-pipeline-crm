import { CircleAlert, Headphones, Mic, Radio, Square, X } from "lucide-react";
import { isAxiosError } from "axios";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  createCallRecordingSession,
  uploadCallRecording,
} from "./callRecording.api";
import styles from "./BrowserCallRecorder.module.css";

type Props = {
  leadId: string;
  contactName: string;
  phone: string;
  onFinished: (recording: { sessionId?: string; durationSeconds: number }) => void;
  onCancel: () => void;
};

type RecorderState = "ready" | "requesting" | "sources-ready" | "starting" | "recording" | "uploading" | "no-audio" | "error";

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function preferredMimeType(): string {
  return ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"]
    .find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

function formatDuration(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function getRecordingError(error: unknown): string {
  if (isAxiosError<{ error?: string; message?: string }>(error)) {
    return error.response?.data?.error ?? error.response?.data?.message ?? error.message;
  }
  return error instanceof Error ? error.message : "Erreur inconnue";
}

export function BrowserCallRecorder({ leadId, contactName, phone, onFinished, onCancel }: Props) {
  const canCreateSession = isUuid(leadId);
  const [state, setState] = useState<RecorderState>("ready");
  const [elapsed, setElapsed] = useState(0);
  const [sourceStatus, setSourceStatus] = useState({ microphone: false, sharedAudio: false });
  const [hasPendingUpload, setHasPendingUpload] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamsRef = useRef<MediaStream[]>([]);
  const contextRef = useRef<AudioContext | null>(null);
  const destinationRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const pendingBlobRef = useRef<Blob | null>(null);
  const sessionIdRef = useRef<string | undefined>(undefined);
  const sessionPromiseRef = useRef<Promise<string | undefined> | null>(null);
  const startedAtRef = useRef<number | undefined>(undefined);
  const finishedRef = useRef(false);

  const release = useCallback(() => {
    streamsRef.current.forEach((stream) => stream.getTracks().forEach((track) => track.stop()));
    streamsRef.current = [];
    void contextRef.current?.close();
    contextRef.current = null;
    destinationRef.current = null;
  }, []);

  useEffect(() => release, [release]);

  useEffect(() => {
    if (state !== "recording") return;
    const timer = window.setInterval(() => {
      setElapsed(Math.max(0, Math.floor((Date.now() - (startedAtRef.current ?? Date.now())) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [state]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (state === "recording" || state === "uploading") event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [state]);

  const ensureSession = async (): Promise<string> => {
    if (sessionIdRef.current) return sessionIdRef.current;
    if (!canCreateSession) {
      throw new Error("Le lead actif n'a pas encore d'identifiant UUID valide.");
    }
    const pendingSession = await sessionPromiseRef.current;
    if (pendingSession) return pendingSession;
    const sessionId = await createCallRecordingSession(leadId);
    sessionIdRef.current = sessionId;
    return sessionId;
  };

  const beginRecording = () => {
    const destination = destinationRef.current;
    if (!destination) {
      setErrorMessage("Les sources audio ne sont plus disponibles. Fermez puis recommencez.");
      setState("error");
      return;
    }
    setState("starting");
    setErrorMessage(null);
    try {
      const mimeType = preferredMimeType();
      const recorder = new MediaRecorder(destination.stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorderRef.current = recorder;
      startedAtRef.current = Date.now();
      setElapsed(0);
      recorder.start(1000);
      setState("recording");
    } catch (error) {
      setErrorMessage(`Le navigateur n’a pas pu lancer l’enregistrement : ${getRecordingError(error)}`);
      setState("error");
      return;
    }
    if (canCreateSession) {
      sessionPromiseRef.current = createCallRecordingSession(leadId)
        .then((sessionId) => {
          sessionIdRef.current = sessionId;
          return sessionId;
        })
        .catch((error) => {
          setErrorMessage(`L’audio est enregistré localement, mais la préparation de l’envoi a échoué : ${getRecordingError(error)}. Une nouvelle tentative sera faite à la fin.`);
          return undefined;
        });
    } else {
      sessionPromiseRef.current = Promise.resolve(undefined);
      setErrorMessage("Le lead n’a pas encore d’identifiant exploitable. L’appel sera enregistré localement puis qualifié sans envoi automatique.");
    }
  };

  const prepareSources = async () => {
    setState("requesting");
    setErrorMessage(null);
    let microphone: MediaStream | null;
    let display: MediaStream | null;
    try {
      // Les deux demandes sont lancées pendant le geste utilisateur. En
      // particulier, getDisplayMedia perdrait son activation transitoire si
      // elle était appelée après avoir attendu le microphone.
      const microphoneRequest = navigator.mediaDevices.getUserMedia({ audio: true });
      const displayRequest = navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
          // Chromium hints; ignored safely by implementations that do not support them.
          systemAudio: "include",
        } as DisplayMediaStreamOptions);
      const [microphoneResult, displayResult] = await Promise.allSettled([
        microphoneRequest,
        displayRequest,
      ]);
      microphone = microphoneResult.status === "fulfilled" ? microphoneResult.value : null;
      display = displayResult.status === "fulfilled" ? displayResult.value : null;

      const micAvailable = Boolean(microphone?.getAudioTracks().length);
      const sharedAvailable = Boolean(display?.getAudioTracks().length);
      setSourceStatus({ microphone: micAvailable, sharedAudio: sharedAvailable });
      streamsRef.current = [microphone, display].filter(Boolean) as MediaStream[];
      if (!micAvailable && !sharedAvailable) {
        release();
        setState("no-audio");
        return;
      }

      const context = new AudioContext();
      contextRef.current = context;
      const destination = context.createMediaStreamDestination();
      destinationRef.current = destination;
      for (const stream of streamsRef.current) {
        if (stream.getAudioTracks().length) {
          const source = context.createMediaStreamSource(stream);
          source.connect(destination);
        }
      }
      display?.getVideoTracks().forEach((track) => track.stop());
      display?.getAudioTracks().forEach((track) => {
        track.addEventListener("ended", () => setSourceStatus((current) => ({ ...current, sharedAudio: false })));
      });

      await context.resume();
      beginRecording();
    } catch {
      release();
      setErrorMessage("Les sources audio n’ont pas pu être préparées.");
      setState("error");
    }
  };

  const finish = async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const durationSeconds = startedAtRef.current
      ? Math.max(0, Math.round((Date.now() - startedAtRef.current) / 1000))
      : 0;
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      release();
      onFinished({ durationSeconds });
      return;
    }
    setState("uploading");
    recorder.addEventListener("stop", async () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
      pendingBlobRef.current = blob;
      setHasPendingUpload(Boolean(blob.size));
      release();
      try {
        if (blob.size && canCreateSession) {
          const sessionId = await ensureSession();
          await uploadCallRecording(sessionId, blob, durationSeconds);
          pendingBlobRef.current = null;
          setHasPendingUpload(false);
          onFinished({ sessionId, durationSeconds });
        } else {
          if (blob.size && !canCreateSession) {
            setErrorMessage("L’appel a été conservé localement, mais aucun envoi serveur n’est possible sans UUID de lead.");
          }
          pendingBlobRef.current = null;
          setHasPendingUpload(false);
          onFinished({ durationSeconds });
        }
      } catch {
        finishedRef.current = false;
        setErrorMessage("L’enregistrement est conservé dans ce navigateur, mais son envoi a échoué.");
        setState("error");
      }
    }, { once: true });
    recorder.stop();
  };

  const retryUpload = async () => {
    const blob = pendingBlobRef.current;
    if (!blob) return;
    if (!canCreateSession) {
      setErrorMessage("Impossible de réessayer l’envoi tant que le lead n’a pas un UUID valide.");
      return;
    }
    setState("uploading");
    try {
      const sessionId = await ensureSession();
      await uploadCallRecording(sessionId, blob, elapsed);
      pendingBlobRef.current = null;
      setHasPendingUpload(false);
      onFinished({ sessionId, durationSeconds: elapsed });
    } catch {
      setErrorMessage("L’envoi a encore échoué. Vous pouvez réessayer sans perdre l’audio.");
      setState("error");
    }
  };

  const canClose = !["recording", "uploading", "requesting", "starting"].includes(state);
  return createPortal(
    <div className={styles.backdrop}>
      <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="browser-call-title">
        <header>
          <span className={styles.icon}><Headphones size={20} /></span>
          <div><small>Appel enregistré</small><h2 id="browser-call-title">{contactName}</h2></div>
          <button type="button" aria-label="Fermer" disabled={!canClose} onClick={onCancel}><X size={18} /></button>
        </header>
        <div className={styles.phone}>{phone}</div>
        <div className={styles.recorder} data-active={state === "recording"}>
          <span className={styles.pulse}><Radio size={24} /></span>
          <strong>{state === "recording" ? "Enregistrement en cours" : state === "uploading" ? "Sauvegarde en cours" : state === "starting" ? "Démarrage de l’enregistrement…" : "Prêt à enregistrer"}</strong>
          <time>{formatDuration(elapsed)}</time>
        </div>
        <div className={styles.sources}>
          <span data-ok={sourceStatus.microphone}><Mic size={15} /> Microphone</span>
          <span data-ok={sourceStatus.sharedAudio}><Headphones size={15} /> Audio partagé</span>
        </div>
        {state === "no-audio" && (
          <p className={styles.warning}><CircleAlert size={16} /> Aucune source audio n’est disponible. Vous pouvez tout de même passer et qualifier l’appel.</p>
        )}
        {errorMessage && <p className={styles.warning}><CircleAlert size={16} /> {errorMessage}</p>}
        {state === "ready" && <p className={styles.notice}>Informez votre interlocuteur de l’enregistrement avant de commencer. Chrome ou Edge vous demandera de choisir l’onglet ou le système audio à partager.</p>}
        <footer>
          {state === "ready" && <button className={styles.primary} type="button" onClick={prepareSources}><Mic size={17} /> Autoriser et enregistrer</button>}
          {(state === "recording" || state === "no-audio" || state === "error") && (
            <>
              {state === "error" && hasPendingUpload && (
                <button className={styles.primary} type="button" onClick={retryUpload}>Réessayer l’envoi</button>
              )}
              {!(state === "error" && hasPendingUpload) && <button className={styles.finish} type="button" onClick={finish}><Square size={15} /> Appel terminé</button>}
            </>
          )}
        </footer>
      </section>
    </div>,
    document.body,
  );
}
