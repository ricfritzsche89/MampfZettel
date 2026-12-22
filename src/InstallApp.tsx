import { useState, useSyncExternalStore } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { Modal } from './components';

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
let deferred: InstallPrompt | null = null;
let installed =
  window.matchMedia('(display-mode: standalone)').matches ||
  Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
// Capture the prompt before login/household setup, not only after entering the kitchen.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferred = event as InstallPrompt;
  notify();
});
window.addEventListener('appinstalled', () => {
  installed = true;
  deferred = null;
  notify();
});
window.matchMedia('(display-mode: standalone)').addEventListener('change', (event) => {
  installed = event.matches;
  notify();
});
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const snapshot = () => (installed ? 'installed' : deferred ? 'prompt' : 'help');

export default function InstallApp({ className = 'button secondary' }: { className?: string }) {
  const status = useSyncExternalStore(subscribe, snapshot);
  const [help, setHelp] = useState(false);
  const [busy, setBusy] = useState(false);
  if (status === 'installed')
    return (
      <span className="installed-label">
        <Smartphone size={17} />
        App installiert
      </span>
    );
  async function install() {
    const prompt = deferred;
    if (!prompt) {
      setHelp(true);
      return;
    }
    setBusy(true);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'dismissed') setHelp(true);
    } catch {
      setHelp(true);
    } finally {
      deferred = null;
      notify();
      setBusy(false);
    }
  }
  return (
    <>
      <button className={className} disabled={busy} onClick={() => void install()}>
        <Download size={18} />
        App installieren
      </button>
      {help && (
        <Modal title="MampfZettel auf deinem Homescreen" onClose={() => setHelp(false)}>
          <div className="modal-body stack">
            <p>
              Starte MampfZettel über ein eigenes App-Symbol, in einem eigenen Fenster ohne
              Browserleiste.
            </p>
            <section>
              <h3>Android · Chrome</h3>
              <p>
                Öffne MampfZettel in Chrome. Tippe auf das Drei-Punkte-Menü und dann auf „App
                installieren“ oder „Zum Startbildschirm hinzufügen“. Bestätige mit „Installieren“.
              </p>
              <a
                href="https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=de"
                target="_blank"
                rel="noreferrer"
              >
                Anleitung von Google
              </a>
            </section>
            <section>
              <h3>iPhone · Safari</h3>
              <p>
                Öffne MampfZettel in Safari. Wähle im Seitenmenü „Teilen“ und „Zum Home-Bildschirm“.
                Lass „Als Web-App öffnen“ eingeschaltet, falls angeboten, und tippe auf
                „Hinzufügen“.
              </p>
              <a
                href="https://support.apple.com/de-de/guide/iphone/iphea86e5236/ios"
                target="_blank"
                rel="noreferrer"
              >
                Anleitung von Apple
              </a>
            </section>
            <p className="muted">
              In einem eingebetteten Browser, etwa in einem Messenger, öffne die Seite zuerst in
              Chrome oder Safari. Die Installation bestätigst du einmal auf deinem Handy.
            </p>
            <a
              className="button secondary"
              href="https://ricfritzsche89.github.io/MampfZettel/"
              target="_blank"
              rel="noreferrer"
            >
              MampfZettel im Browser öffnen
            </a>
          </div>
        </Modal>
      )}
    </>
  );
}
