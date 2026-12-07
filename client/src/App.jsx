import './App.css';

function LeftRibbon() {
  return (
    <svg
      className="ribbon ribbon-left"
      viewBox="0 0 380 800"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Flowing layered Spotify-inspired brand curves */}
      <path
        d="M-60 -20C90 95 165 215 95 360C35 485 -40 575 -50 740"
        stroke="#ECFDF5"
        strokeWidth="92"
        strokeLinecap="round"
      />
      <path
        d="M-50 40C72 140 132 245 72 375C22 485 -35 585 -40 730"
        stroke="#A7F3D0"
        strokeWidth="22"
        strokeLinecap="round"
      />
      <path
        d="M-40 110C48 188 92 272 44 378C8 460 -28 545 -30 660"
        stroke="#00A859"
        strokeWidth="8"
        strokeLinecap="round"
      />
      {/* Subtle geometric accents in brand palette */}
      <circle cx="132" cy="176" r="7" fill="#00A859" />
      <rect
        x="104"
        y="430"
        width="26"
        height="8"
        rx="4"
        transform="rotate(-28 104 430)"
        fill="#262626"
        opacity="0.85"
      />
      <circle cx="62" cy="540" r="5" fill="#34D399" />
    </svg>
  );
}

function RightRibbon() {
  return (
    <svg
      className="ribbon ribbon-right"
      viewBox="0 0 380 800"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Flowing layered Spotify-inspired brand curves */}
      <path
        d="M440 60C290 175 215 295 285 440C345 565 420 655 430 820"
        stroke="#ECFDF5"
        strokeWidth="92"
        strokeLinecap="round"
      />
      <path
        d="M430 120C308 220 248 325 308 455C358 565 415 665 420 810"
        stroke="#A7F3D0"
        strokeWidth="22"
        strokeLinecap="round"
      />
      <path
        d="M420 190C332 268 288 352 336 458C372 540 408 625 410 740"
        stroke="#00A859"
        strokeWidth="8"
        strokeLinecap="round"
      />
      {/* Subtle geometric accents in brand palette */}
      <rect
        x="248"
        y="252"
        width="26"
        height="8"
        rx="4"
        transform="rotate(24 248 252)"
        fill="#262626"
        opacity="0.85"
      />
      <circle cx="244" cy="596" r="7" fill="#00A859" />
      <circle cx="312" cy="144" r="5" fill="#34D399" />
    </svg>
  );
}

function App() {
  return (
    <main className="landing">
      <LeftRibbon />
      <RightRibbon />

      <section className="hero" aria-label="UNIPYQ Coming Soon">
        <div className="logo-wrap">
          <img
            src="/logo.png"
            alt="UNIPYQ"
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
