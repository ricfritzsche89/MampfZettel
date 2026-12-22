import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { X, ArrowRight, ChefHat, ImageOff, LoaderCircle } from 'lucide-react';
import type { Action, Kitchen, Recipe } from './domain';
import { photoBlob, type Household, type KitchenSync, type SyncView } from './lib/backend';
export type Page = 'home' | 'shopping' | 'recipes' | 'week' | 'profile';
export interface KitchenContextValue {
  state: Kitchen;
  household: Household;
  userName: string;
  userId: string;
  preview: boolean;
  view: SyncView;
  sync: KitchenSync;
  navigate: (page: Page) => void;
  dispatch: (action: Action, message?: string) => Promise<void>;
  toast: (message: string, error?: boolean) => void;
}
export const KitchenContext = createContext<KitchenContextValue | null>(null);
export function useKitchen() {
  const value = useContext(KitchenContext);
  if (!value) throw new Error('Küche nicht bereit.');
  return value;
}
export function Brand({ small = false }: { small?: boolean }) {
  return (
    <div className={`brand ${small ? 'brand-small' : ''}`}>
      <span className="brand-icon">
        <ChefHat size={small ? 21 : 26} strokeWidth={2.2} />
      </span>
      <span>
        Mampf<span className="brand-light">Zettel</span>
        <i />
      </span>
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      dialog.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? 'modal-wide' : ''}`}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            onClose();
        }
      }}
    >
      <header className="modal-header">
        <h2 id={id}>{title}</h2>
        <button className="icon-button" onClick={onClose} aria-label="Schließen">
          <X size={21} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Confirm({
  title,
  children,
  onConfirm,
  onClose,
  label = 'Bestätigen',
}: {
  title: string;
  children: ReactNode;
  onConfirm: () => Promise<void>;
  onClose: () => void;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <Modal
      title={title}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className="modal-body">
        <p>{children}</p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
      <footer className="modal-footer">
        <button className="button secondary" disabled={busy} onClick={onClose}>
          Abbrechen
        </button>
        <button
          className="button danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
              onClose();
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Bitte erneut versuchen.');
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy && <LoaderCircle className="spin" size={17} />}
          {label}
        </button>
      </footer>
    </Modal>
  );
}
export function Photo({
  recipe,
  className = '',
}: {
  recipe: Pick<Recipe, 'image' | 'emoji' | 'name'>;
  className?: string;
}) {
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let objectURL = '';
    setSrc('');
    setFailed(false);
    if (!recipe.image) return;
    if (!recipe.image.startsWith('storage:')) {
      if (/^(blob:|data:image\/|https:\/\/)/.test(recipe.image)) setSrc(recipe.image);
      else setFailed(true);
      return;
    }
    void photoBlob(recipe.image)
      .then((blob) => {
        if (blob && active) {
          objectURL = URL.createObjectURL(blob);
          setSrc(objectURL);
        } else if (active) setFailed(true);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (objectURL) URL.revokeObjectURL(objectURL);
    };
  }, [recipe.image]);
  return (
    <div className={`recipe-photo ${className}`}>
      {src && !failed ? (
        <img src={src} alt={recipe.name} loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <>
          <span className="recipe-emoji" aria-hidden="true">
            {recipe.emoji || '🍽️'}
          </span>
          {failed && (
            <span className="photo-unavailable">
              <ImageOff size={13} />
              Bild gerade nicht verfügbar
            </span>
          )}
        </>
      )}
    </div>
  );
}
export function Empty({
  icon,
  title,
  children,
  action,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}
export function SectionTitle({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="section-title">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
      </div>
      {children}
    </div>
  );
}
export function LinkButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button className="text-button" onClick={onClick}>
      {children}
      <ArrowRight size={16} />
    </button>
  );
}
