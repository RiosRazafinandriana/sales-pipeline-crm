import { useEffect } from "react";

/**
 * Ferme un dialogue à la touche Échap, sauf pendant qu'une mutation est en
 * cours : fermer à ce moment-là masquerait le résultat de l'action.
 */
export function useDialogEscape(onClose: () => void, locked: boolean) {
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !locked) onClose();
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [locked, onClose]);
}
