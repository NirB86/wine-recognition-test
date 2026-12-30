// A photo full screen: the whole picture, nothing cut. Tap outside it or Close to go back.
import { useEffect } from "react";
import { usePhotoUrl } from "./bits";
import { CameraIcon, CloseIcon } from "./Icons";
import { tr } from "../lib/i18n";

export function PhotoViewer({ id, alt, onClose, onReplace }: { id: string; alt: string; onClose: () => void; onReplace?: () => void }) {
  const url = usePhotoUrl(id);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="photo-viewer" role="dialog" aria-modal="true" aria-label={alt} onClick={onClose}>
      <button className="icon-btn photo-viewer-close" onClick={onClose} aria-label={tr("Close")}><CloseIcon /></button>
      {url && <img src={url} alt={alt} onClick={(e) => e.stopPropagation()} />}
      {onReplace && (
        <button className="btn photo-viewer-replace" onClick={(e) => { e.stopPropagation(); onReplace(); }}>
          <CameraIcon s={16} /> {tr("Replace photo")}
        </button>
      )}
    </div>
  );
}
