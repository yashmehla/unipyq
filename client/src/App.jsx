import './App.css';

function SideFlairsLeft() {
  return (
    <svg
      className="flairs flairs-left"
      viewBox="0 0 260 520"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Curved ribbons / squiggles */}
      <path
        d="M44 108C64 96 76 116 96 104"
        stroke="#00A859"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M118 256C106 276 128 292 114 312"
        stroke="#F59E0B"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M52 388C72 374 92 392 112 378"
        stroke="#FB7185"
        strokeWidth="4.5"
        strokeLinecap="round"
      />

      {/* Tilted confetti dashes */}
      <rect
        x="138"
        y="74"
        width="18"
        height="7"
        rx="3.5"
        transform="rotate(-28 138 74)"
        fill="#262626"
      />
      <rect
        x="36"
        y="214"
        width="16"
        height="7"
        rx="3.5"
        transform="rotate(34 36 214)"
        fill="#38BDF8"
      />
      <rect
        x="156"
        y="334"
        width="18"
        height="7"
        rx="3.5"
        transform="rotate(-18 156 334)"
        fill="#00A859"
      />
      <rect
        x="82"
        y="452"
        width="16"
        height="7"
        rx="3.5"
        transform="rotate(24 82 452)"
        fill="#F59E0B"
      />

      {/* Geometric triangles & dots */}
      <polygon points="94,162 110,170 98,184" fill="#F59E0B" />
      <polygon points="48,308 62,298 64,316" fill="#00A859" />
      <polygon points="168,424 182,434 166,442" fill="#38BDF8" />

      <circle cx="176" cy="148" r="6" fill="#FB7185" />
      <circle cx="72" cy="54" r="5" fill="#F59E0B" />
      <circle cx="146" cy="212" r="4.5" fill="#00A859" />
      <circle cx="32" cy="442" r="5.5" fill="#262626" />
      <circle cx="192" cy="276" r="4.5" fill="#38BDF8" />
    </svg>
  );
}

function SideFlairsRight() {
  return (
    <svg
      className="flairs flairs-right"
      viewBox="0 0 260 520"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Curved ribbons / squiggles */}
      <path
        d="M216 122C196 110 184 130 164 118"
        stroke="#00A859"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M142 238C154 258 132 274 146 294"
        stroke="#FB7185"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M208 398C188 384 168 402 148 388"
        stroke="#F59E0B"
        strokeWidth="4.5"
        strokeLinecap="round"
      />

      {/* Tilted confetti dashes */}
      <rect
        x="104"
        y="68"
        width="18"
        height="7"
        rx="3.5"
        transform="rotate(28 104 68)"
        fill="#262626"
      />
      <rect
        x="206"
        y="218"
        width="16"
        height="7"
        rx="3.5"
        transform="rotate(-34 206 218)"
        fill="#F59E0B"
      />
      <rect
        x="86"
        y="344"
        width="18"
        height="7"
        rx="3.5"
        transform="rotate(20 86 344)"
        fill="#00A859"
      />
      <rect
        x="162"
        y="456"
        width="16"
        height="7"
        rx="3.5"
        transform="rotate(-24 162 456)"
        fill="#38BDF8"
      />

      {/* Geometric triangles & dots */}
      <polygon points="166,174 150,182 162,196" fill="#38BDF8" />
      <polygon points="212,312 198,302 196,320" fill="#00A859" />
      <polygon points="92,420 78,430 94,438" fill="#FB7185" />

      <circle cx="84" cy="144" r="6" fill="#F59E0B" />
      <circle cx="188" cy="58" r="5" fill="#FB7185" />
      <circle cx="114" cy="216" r="4.5" fill="#00A859" />
      <circle cx="228" cy="444" r="5.5" fill="#262626" />
      <circle cx="68" cy="282" r="4.5" fill="#38BDF8" />
    </svg>
  );
}

function App() {
  return (
    <main className="landing">
      <SideFlairsLeft />
      <SideFlairsRight />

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
