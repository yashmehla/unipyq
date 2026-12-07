import './App.css';

function App() {
  return (
    <main className="landing">
      <div className="ambient-glow" aria-hidden="true" />
      <div className="dot-grid" aria-hidden="true" />

      <section className="hero" aria-label="UNIPYQ Coming Soon">
        <div className="logo-wrap">
          <img
            src="/logo.png"
            alt="UNIPYQ"
            className="logo"
            draggable="false"
          />
        </div>

        <div className="coming-soon-badge">
          <span className="pulse-dot" aria-hidden="true" />
          <span className="coming-soon-text">Coming Soon</span>
        </div>
      </section>
    </main>
  );
}

export default App;
