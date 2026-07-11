const clock = document.getElementById("clock");
const statusDot = document.getElementById("statusDot");
const emptyState = document.getElementById("emptyState");
const dockBlocks = document.querySelectorAll(".dock__block");

const homeContent = emptyState.innerHTML;

function updateClock() {
  const now = new Date();

  clock.textContent = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function openWorkspace(name) {
  emptyState.innerHTML = `
    <div class="workspace">
      <p class="workspace__label">CURRENT WORKSPACE</p>
      <h1 class="workspace__title">${name}</h1>
      <button class="workspace__back" id="backHome">
        ← Back to Home
      </button>
    </div>
  `;

  document
    .getElementById("backHome")
    .addEventListener("click", returnHome);
}

function returnHome() {
  emptyState.innerHTML = homeContent;
}

dockBlocks.forEach((block) => {
  block.addEventListener("click", () => {
    const name = block.querySelector(".dock__name").textContent;
    openWorkspace(name);
  });
});

updateClock();
setInterval(updateClock, 1000);

statusDot.title = "PepePad active";