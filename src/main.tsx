import { StrictMode, Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './contrast.css';
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('MampfZettel:', error.message, info.componentStack);
  }
  render() {
    return this.state.failed ? (
      <div className="setup-page">
        <section className="card stack">
          <h1>Ein kleiner Küchenpatzer.</h1>
          <p>Bitte lade die App erneut. Deine gespeicherten Daten bleiben erhalten.</p>
          <button className="button" onClick={() => window.location.reload()}>
            Erneut öffnen
          </button>
        </section>
      </div>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Boundary>
      <App />
    </Boundary>
  </StrictMode>,
);
