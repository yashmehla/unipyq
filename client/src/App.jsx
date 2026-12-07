import './App.css';

function LeftSideArtwork() {
  return (
    <svg
      className="side-art side-art-left"
      viewBox="0 0 460 900"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="xMinYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="leftBandMain" x1="0" y1="60" x2="260" y2="780" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00A859" />
          <stop offset="55%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#6EE7B7" />
        </linearGradient>
        <linearGradient id="leftBandSoft" x1="-40" y1="0" x2="280" y2="860" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D1FAE5" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#ECFDF5" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id="leftCharcoal" x1="20" y1="300" x2="180" y2="700" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#262626" />
          <stop offset="100%" stopColor="#404040" />
        </linearGradient>
      </defs>

      {/* Soft wide backdrop ribbon */}
      <path
        d="M-80 -30C120 85 235 230 145 415C65 580 -35 675 -55 920"
        stroke="url(#leftBandSoft)"
        strokeWidth="150"
        strokeLinecap="round"
      />

      {/* Secondary overlapping mint arc */}
      <path
        d="M-60 150C85 215 170 330 105 475C48 602 -20 700 -30 880"
        stroke="#A7F3D0"
        strokeWidth="42"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Primary vibrant emerald ribbon */}
      <path
        d="M-45 65C95 160 165 275 90 420C25 545 -25 650 -20 830"
        stroke="url(#leftBandMain)"
        strokeWidth="16"
        strokeLinecap="round"
      />

      {/* Intersecting bold charcoal arc */}
      <path
        d="M-30 560C75 510 155 565 185 650"
        stroke="url(#leftCharcoal)"
        strokeWidth="18"
        strokeLinecap="round"
      />

      {/* Floating Spotify-style geometric flairs */}
      <g className="flair-float-slow">
        <circle cx="215" cy="185" r="22" stroke="#00A859" strokeWidth="7" />
        <circle cx="268" cy="312" r="9" fill="#00A859" />
        <rect
          x="175"
          y="420"
          width="46"
          height="14"
          rx="7"
          transform="rotate(-26 175 420)"
          fill="#262626"
        />
      </g>

      <g className="flair-float-reverse">
        {/* 4-point sparkle */}
        <path
          d="M148 112L153 127L168 132L153 137L148 152L143 137L128 132L143 127Z"
          fill="#00A859"
        />
        <circle cx="110" cy="690" r="14" fill="#34D399" opacity="0.85" />
        <circle cx="222" cy="548" r="7" fill="#B91C1C" opacity="0.85" />
        <path
          d="M68 320C84 306 102 324 118 310"
          stroke="#262626"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

function RightSideArtwork() {
  return (
    <svg
      className="side-art side-art-right"
      viewBox="0 0 460 900"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="rightBandMain" x1="460" y1="80" x2="200" y2="820" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="45%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#00A859" />
        </linearGradient>
        <linearGradient id="rightBandSoft" x1="500" y1="40" x2="180" y2="880" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ECFDF5" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#D1FAE5" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id="rightCharcoal" x1="440" y1="180" x2="260" y2="380" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#262626" />
          <stop offset="100%" stopColor="#404040" />
        </linearGradient>
      </defs>

      {/* Soft wide backdrop ribbon */}
      <path
        d="M540 -10C340 120 225 265 315 460C395 630 495 720 515 940"
        stroke="url(#rightBandSoft)"
        strokeWidth="150"
        strokeLinecap="round"
      />

      {/* Secondary overlapping mint arc */}
      <path
        d="M520 80C375 160 290 290 355 445C412 580 480 685 490 880"
        stroke="#A7F3D0"
        strokeWidth="42"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Primary vibrant emerald ribbon */}
      <path
        d="M505 70C365 170 295 295 370 445C435 575 485 680 480 850"
        stroke="url(#rightBandMain)"
        strokeWidth="16"
        strokeLinecap="round"
      />

      {/* Intersecting bold charcoal arc */}
      <path
        d="M490 265C385 215 305 265 275 350"
        stroke="url(#rightCharcoal)"
        strokeWidth="18"
        strokeLinecap="round"
      />

      {/* Floating Spotify-style geometric flairs */}
      <g className="flair-float-reverse">
        <circle cx="245" cy="695" r="22" stroke="#00A859" strokeWidth="7" />
        <circle cx="195" cy="560" r="9" fill="#00A859" />
        <rect
          x="235"
          y="445"
          width="46"
          height="14"
          rx="7"
          transform="rotate(24 235 445)"
          fill="#262626"
        />
      </g>

      <g className="flair-float-slow">
        {/* 4-point sparkle */}
        <path
          d="M312 736L317 751L332 756L317 761L312 776L307 761L292 756L307 751Z"
          fill="#00A859"
        />
        <circle cx="348" cy="175" r="14" fill="#34D399" opacity="0.85" />
        <circle cx="236" cy="322" r="7" fill="#B91C1C" opacity="0.85" />
        <path
          d="M392 565C376 551 358 569 342 555"
          stroke="#262626"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

function App() {
  return (
    <main className="landing">
      <LeftSideArtwork />
      <RightSideArtwork />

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
