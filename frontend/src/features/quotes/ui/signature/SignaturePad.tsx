import { useEffect, useRef, useState } from "react";
import { Eraser } from "lucide-react";
import styles from "./SignaturePad.module.css";

type SignaturePadProps = {
  disabled?: boolean;
  onChange: (dataUrl: string | null) => void;
};

const STROKE_WIDTH = 2.2;

/**
 * Tracé de signature sur un `<canvas>` natif, sans librairie.
 *
 * Le canevas est dimensionné en pixels réels (largeur CSS multipliée par le
 * `devicePixelRatio`) : sans cela, le tracé exporté serait flou sur les écrans
 * à forte densité, et c'est ce PNG qui sera apposé sur le document signé.
 */
export default function SignaturePad({ disabled, onChange }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ratio = window.devicePixelRatio || 1;
    const { width, height } = canvas.getBoundingClientRect();

    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);

    const context = canvas.getContext("2d");
    if (!context) return;

    context.scale(ratio, ratio);
    context.lineWidth = STROKE_WIDTH;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#0d1b16";
  }, []);

  function pointerPosition(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled) return;

    const context = canvasRef.current?.getContext("2d");
    if (!context) return;

    // La capture évite que le tracé s'interrompe si le doigt ou la souris sort
    // du canevas en cours de geste.
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;

    const { x, y } = pointerPosition(event);
    context.beginPath();
    context.moveTo(x, y);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || disabled) return;

    const context = canvasRef.current?.getContext("2d");
    if (!context) return;

    const { x, y } = pointerPosition(event);
    context.lineTo(x, y);
    context.stroke();
  }

  function handlePointerUp(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;

    drawingRef.current = false;
    event.currentTarget.releasePointerCapture(event.pointerId);

    setHasStroke(true);
    onChange(canvasRef.current?.toDataURL("image/png") ?? null);
  }

  function clear() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    context.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
    onChange(null);
  }

  return (
    <div className={styles.wrapper} data-disabled={disabled ? "true" : undefined}>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        aria-label="Zone de tracé de votre signature"
        role="img"
      />
      {!hasStroke && (
        <span className={styles.placeholder} aria-hidden="true">
          Signez ici
        </span>
      )}
      <button
        type="button"
        className={styles.clear}
        onClick={clear}
        disabled={disabled || !hasStroke}
      >
        <Eraser size={14} />
        Effacer
      </button>
    </div>
  );
}
