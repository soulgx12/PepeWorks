const clock = document.getElementById("clock");
const statusDot = document.getElementById("statusDot");
const mainWorkspace = document.getElementById("mainWorkspace");
const subsystemView = document.getElementById("subsystemView");
const colorSystemView = document.getElementById("colorSystemView");
const subsystemTitle = document.getElementById("subsystemTitle");
const backButton = document.getElementById("backButton");
const closeColorSystemBtn = document.getElementById("closeColorSystemBtn");
const openColorSystemBtn = document.getElementById("openColorSystemBtn");
const locationLabel = document.getElementById("locationLabel");
const entranceButtons = document.querySelectorAll("[data-workspace]");

// Subsystem demo card elements
const subsystemDemoCard = document.getElementById("subsystemDemoCard");
const subsystemDemoIcon = document.getElementById("subsystemDemoIcon");
const subsystemDemoLabel = document.getElementById("subsystemDemoLabel");

const assetLabels = {
  "Calendar": {
    label: "Calendar / Time Console",
    color: "mint",
    icon: "◷",
    accent: "Status Mint"
  },
  "Library": {
    label: "Library / Archive",
    color: "violet",
    icon: "◈",
    accent: "Electric Violet"
  },
  "The Later": {
    label: "The Later / Cryogenic Vault",
    color: "amber",
    icon: "◉",
    accent: "Warning Amber"
  },
  "Builder": {
    label: "Builder / Fabrication",
    color: "violet",
    icon: "⊞",
    accent: "Electric Violet + Signal Magenta"
  }
};

const colorClasses = {
  mint:   { card: "demo-card--mint",   icon: "demo-card__icon--mint",   title: "subsystem-view__title--mint" },
  violet: { card: "demo-card--violet",  icon: "demo-card__icon--violet",  title: "subsystem-view__title--violet" },
  amber:  { card: "demo-card--amber",   icon: "demo-card__icon--amber",   title: "subsystem-view__title--amber" },
  cyan:   { card: "demo-card--cyan",    icon: "demo-card__icon--cyan",    title: "subsystem-view__title--cyan" },
  magenta:{ card: "demo-card--magenta", icon: "demo-card__icon--magenta", title: "subsystem-view__title--magenta" }
};

function updateClock() {
  const now = new Date();
  clock.textContent = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function openSubsystem(name) {
  const info = assetLabels[name];

  subsystemTitle.textContent = name;
  if (info) {
    // Set dynamic subsystem card
    const cc = colorClasses[info.color];

    // Reset all color classes
    subsystemDemoCard.className = "demo-card " + cc.card;
    subsystemDemoIcon.className = "demo-card__icon " + cc.icon;
    subsystemDemoIcon.textContent = info.icon;
    subsystemDemoLabel.textContent = info.label;
    subsystemTitle.className = "subsystem-view__title " + (cc.title || "");

    // Update the description
    const desc = subsystemDemoCard.querySelector(".demo-card__sub");
    if (desc) {
      desc.textContent = "Accent color: " + info.accent + " — used for icons, borders, hover states, and section indicators only. Main surfaces remain Void / Midnight / Deep Panel.";
    }
  }

  locationLabel.textContent = name.toUpperCase();
  mainWorkspace.classList.add("is-hidden");
  subsystemView.classList.add("active");
  colorSystemView.classList.remove("active");
  document.title = name + " — PepePad";
}

function returnToMain() {
  subsystemView.classList.remove("active");
  colorSystemView.classList.remove("active");
  mainWorkspace.classList.remove("is-hidden");
  locationLabel.textContent = "MAIN WORKSPACE";
  document.title = "PepePad";
}

function openColorSystem() {
  mainWorkspace.classList.add("is-hidden");
  subsystemView.classList.remove("active");
  colorSystemView.classList.add("active");
  locationLabel.textContent = "COLOR SYSTEM REFERENCE";
  document.title = "Color System — PepePad";
}

// Subsystem entrance buttons
entranceButtons.forEach((button) => {
  button.addEventListener("click", () => {
    openSubsystem(button.dataset.workspace);
  });
});

backButton.addEventListener("click", returnToMain);
closeColorSystemBtn.addEventListener("click", returnToMain);
openColorSystemBtn.addEventListener("click", openColorSystem);

// ESC to return to main
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (subsystemView.classList.contains("active") || colorSystemView.classList.contains("active")) {
      returnToMain();
    }
  }
});

statusDot.title = "PepePad active — Live Feed";

updateClock();
setInterval(updateClock, 1000);
