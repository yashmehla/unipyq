import './App.css';

function PartyPopperLeft() {
  return (
    <svg
      className="popper popper-left"
      viewBox="0 0 220 260"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Popper cone */}
      <g className="popper-cone">
        <path
          d="M24 236L56 154L104 202L24 236Z"
          fill="#262626"
        />
        <path
          d="M40 195L80 178L70 168L45 182Z"
          fill="#00A859"
        />
        <path
          d="M32 215L92 190L86 184L35 206Z"
          fill="#F59E0B"
        />
        <ellipse
          cx="80"
          cy="178"
          rx="34"
          ry="10"
          transform="rotate(45 80 178)"
          fill="#3F3F46"
        />
      </g>

      {/* Confetti burst */}
      <g className="confetti-burst">
        <path
          d="M96 146C106 128 122 126 128 110"
          stroke="#00A859"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M114 168C134 158 142 142 162 138"
          stroke="#F59E0B"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M78 134C78 112 92 100 86 80"
          stroke="#FB7185"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <polygon points="142,88 154,94 146,104" fill="#00A859" />
        <polygon points="108,58 118,68 104,72" fill="#F59E0B" />
        <rect
          x="166"
          y="102"
          width="11"
          height="6"
          rx="1"
          transform="rotate(-28 166 102)"
          fill="#262626"
        />
        <rect
          x="126"
          y="174"
          width="12"
          height="5"
          rx="1"
          transform="rotate(18 126 174)"
          fill="#00A859"
        />
        <circle cx="158" cy="64" r="4.5" fill="#FB7185" />
        <circle cx="72" cy="54" r="3.5" fill="#00A859" />
        <circle cx="186" cy="148" r="4" fill="#F59E0B" />
        <path
          d="M134 128L142 122L140 132Z"
          fill="#38BDF8"
        />
      </g>
    </svg>
  );
}

function PartyPopperRight() {
  return (
    <svg
      className="popper popper-right"
      viewBox="0 0 220 260"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Popper cone (mirrored) */}
      <g className="popper-cone">
        <path
          d="M196 236L164 154L116 202L196 236Z"
          fill="#262626"
        />
        <path
          d="M180 195L140 178L150 168L175 182Z"
          fill="#00A859"
        />
        <path
          d="M188 215L128 190L134 184L185 206Z"
          fill="#F59E0B"
        />
        <ellipse
          cx="140"
          cy="178"
          rx="34"
          ry="10"
          transform="rotate(-45 140 178)"
          fill="#3F3F46"
        />
      </g>

      {/* Confetti burst */}
      <g className="confetti-burst">
        <path
          d="M124 146C114 128 98 126 92 110"
          stroke="#00A859"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M106 168C86 158 78 142 58 138"
          stroke="#F59E0B"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M142 134C142 112 128 100 134 80"
          stroke="#FB7185"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <polygon points="78,88 66,94 74,104" fill="#00A859" />
        <polygon points="112,58 102,68 116,72" fill="#F59E0B" />
        <rect
          x="43"
          y="102"
          width="11"
          height="6"
          rx="1"
          transform="rotate(28 43 102)"
          fill="#262626"
        />
        <rect
          x="82"
          y="174"
          width="12"
          height="5"
          rx="1"
          transform="rotate(-18 82 174)"
          fill="#00A859"
        />
        <circle cx="62" cy="64" r="4.5" fill="#FB7185" />
        <circle cx="148" cy="54" r="3.5" fill="#00A859" />
        <circle cx="34" cy="148" r="4" fill="#F59E0B" />
        <path
          d="M86 128L78 122L80 132Z"
          fill="#38BDF8"
        />
      </g>
    </svg>
  );
}

function App() {
  return (
    <main className="landing">
      <PartyPopperLeft />
      <PartyPopperRight />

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
          <span className="accent-line" aria-hidden="true" />
          <h1 className="coming-soon-title">Coming Soon</h1>
        </div>
      </section>
    </main>
  );
}

export default App;
