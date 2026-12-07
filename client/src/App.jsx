import './App.css';

function CornerTopLeft() {
  return (
    <svg
      className="corner-art corner-top-left"
      viewBox="0 0 320 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="0" cy="0" r="220" stroke="#ECFDF5" strokeWidth="64" />
      <path
        d="M-20 140C72 132 132 72 140 -20"
        stroke="#00A859"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M-15 196C106 184 184 106 196 -15"
        stroke="#A7F3D0"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="176" cy="96" r="6" fill="#00A859" />
      <circle cx="88" cy="184" r="4.5" fill="#262626" />
      <rect
        x="122"
        y="128"
        width="22"
        height="7"
        rx="3.5"
        transform="rotate(-45 122 128)"
        fill="#262626"
      />
    </svg>
  );
}

function CornerBottomRight() {
  return (
    <svg
      className="corner-art corner-bottom-right"
      viewBox="0 0 320 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="320" cy="320" r="220" stroke="#ECFDF5" strokeWidth="64" />
      <path
        d="M340 180C248 188 188 248 180 340"
        stroke="#00A859"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M335 124C214 136 136 214 124 335"
        stroke="#A7F3D0"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="144" cy="224" r="6" fill="#00A859" />
      <circle cx="232" cy="136" r="4.5" fill="#262626" />
      <rect
        x="176"
        y="186"
        width="22"
        height="7"
        rx="3.5"
        transform="rotate(-45 176 186)"
        fill="#B91C1C"
        opacity="0.85"
      />
    </svg>
  );
}

function DesktopSideAccents() {
  return (
    <>
      <svg
        className="desktop-accent desktop-accent-left"
        viewBox="0 0 160 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M-20 80C45 115 65 190 10 250"
          stroke="#A7F3D0"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <circle cx="72" cy="152" r="10" stroke="#00A859" strokeWidth="3.5" />
        <circle cx="46" cy="212" r="4" fill="#262626" />
      </svg>

      <svg
        className="desktop-accent desktop-accent-right"
        viewBox="0 0 160 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M180 70C115 105 95 180 150 240"
          stroke="#A7F3D0"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <circle cx="88" cy="168" r="10" stroke="#00A859" strokeWidth="3.5" />
        <circle cx="114" cy="108" r="4" fill="#262626" />
      </svg>
    </>
  );
}

function App() {
  return (
    <main className="landing">
      <CornerTopLeft />
      <CornerBottomRight />
      <DesktopSideAccents />

      <section className="hero" aria-label="UNIPYQ Coming Soon">
        <div className="logo-wrap">
          <img
            src="/logo.png"
            alt="UNIPYQ — A CodeLABS Project"
            className="logo"
            draggable="false"
          />
        </div>

        <div className="coming-soon-block">
          <span className="accent-rule" aria-hidden="true" />
          <h1 className="coming-soon-title">Coming Soon</h1>
        </div>
      </section>
    </main>
  );
}

export default App;
