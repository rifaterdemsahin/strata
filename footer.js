import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";

mermaid.initialize({
  startOnLoad: true,
  theme: "dark",
  themeVariables: {
    primaryColor: "#161b26",
    primaryTextColor: "#eef1f7",
    primaryBorderColor: "#38bdf8",
    lineColor: "#38bdf8",
    secondaryColor: "#121620",
    tertiaryColor: "#0b0d12"
  }
});

function formatTimeAgo(isoString) {
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return null;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 10) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) return remMins > 0 ? `${hours}h ${remMins}m ago` : `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h ago`;
}

async function populateFooter() {
  const commitEl = document.getElementById("deploy-commit");
  if (!commitEl) return;

  let ageEl = document.getElementById("deploy-age");
  if (!ageEl) {
    ageEl = document.createElement("span");
    ageEl.id = "deploy-age";
    ageEl.className = "commit-badge";
    ageEl.style.marginLeft = "6px";
    commitEl.insertAdjacentElement("afterend", ageEl);
  }

  try {
    const res = await fetch("/api/meta");
    if (!res.ok) return;
    const data = await res.json();
    if (data.gitCommit && data.gitCommit !== "local") {
      commitEl.textContent = `🔖 commit ${data.gitCommit}`;
      commitEl.href = `https://github.com/rifaterdemsahin/strata/commit/${data.gitCommit}`;
    }
    if (data.deployedAt && data.deployedAt !== "local") {
      const renderAge = () => {
        const ago = formatTimeAgo(data.deployedAt);
        if (ago) {
          ageEl.textContent = `⏱️ deployed ${ago}`;
          ageEl.title = `Deployed at ${data.deployedAt}`;
        }
      };
      renderAge();
      setInterval(renderAge, 15_000);
    }
  } catch {
    // Fallback when served statically without server.js
  }
}

populateFooter();
