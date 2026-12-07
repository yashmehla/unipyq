import './App.css';

function SideFlairsLeft() {
  return (
    <svg
      className="flairs flairs-left"
      viewBox="0 0 360 760"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Large sweeping arc bleeding off left edge */}
      <path
        d="M-30 90C95 90 170 165 170 285"
        stroke="#00A859"
        strokeWidth="26"
        strokeLinecap="round"
      />

      {/* Bold rotated capsule */}
      <rect
        x="120"
        y="36"
        width="88"
        height="30"
        rx="15"
        transform="rotate(-24 120 36)"
        fill="#FBBF24"
      />

      {/* Chunky wavy ribbon */}
      <path
        d="M18 395C66 360 112 435 162 396C196 369 224 398 250 382"
        stroke="#FB7185"
        strokeWidth="18"
        strokeLinecap="round"
      />

      {/* Bold geometric diamond / triangle */}
      <polygon points="48,255 112,285 62,332" fill="#262626" />

      {/* Large solid circle bleeding off edge */}
      <circle cx="16" cy="545" r="54" fill="#38BDF8" />

      {/* Medium emerald pill */}
      <rect
        x="96"
        y="505"
        width="104"
        height="32"
        rx="16"
        transform="rotate(28 96 505)"
        fill="#00A859"
      />

      {/* Bottom sweeping curve */}
      <path
        d="M-20 690C58 640 128 698 205 645"
        stroke="#FBBF24"
        strokeWidth="20"
        strokeLinecap="round"
      />

      {/* Crisp accent dots */}
      <circle cx="228" cy="184" r="14" fill="#262626" />
      <circle cx="195" cy="462" r="11" fill="#FB7185" />
    </svg>
  );
}

function SideFlairsRight() {
  return (
    <svg
      className="flairs flairs-right"
      viewBox="0 0 360 760"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Large top-right solid circle bleeding off edge */}
      <circle cx="344" cy="145" r="58" fill="#00A859" />

      {/* Bold tilted capsule */}
      <rect
        x="150"
        y="88"
        width="96"
        height="30"
        rx="15"
        transform="rotate(22 150 88)"
        fill="#FB7185"
      />

      {/* Sweeping wave ribbon */}
      <path
        d="M110 282C155 244 202 316 252 276C290 245 325 274 375 256"
        stroke="#FBBF24"
        strokeWidth="20"
        strokeLinecap="round"
      />

      {/* Bold geometric triangle */}
      <polygon points="314,352 246,388 298,434" fill="#38BDF8" />

      {/* Large sweeping arc at bottom right */}
      <path
        d="M390 480C265 480 190 555 190 675"
        stroke="#262626"
        strokeWidth="26"
        strokeLinecap="round"
      />

      {/* Chunky emerald pill */}
      <rect
        x="148"
        y="468"
        width="98"
        height="32"
        rx="16"
        transform="rotate(-26 148 468)"
        fill="#00A859"
      />

      {/* Crisp accent dots */}
      <circle cx="132" cy="186" r="13" fill="#38BDF8" />
      <circle cx="145" cy="610" r="15" fill="#FBBF24" />
      <circle cx="298" cy="655" r="12" fill="#FB7185" />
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
