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

async function populateFooter() {
  const commitEl = document.getElementById("deploy-commit");
  if (!commitEl) return;
  try {
    const res = await fetch("/api/meta");
    if (res.ok) {
      const data = await res.json();
      if (data.gitCommit && data.gitCommit !== "local") {
        commitEl.textContent = `🔖 commit ${data.gitCommit}`;
        commitEl.href = `https://github.com/rifaterdemsahin/strata/commit/${data.gitCommit}`;
      }
    }
  } catch {
    // Fallback to static commit text already rendered in footer
  }
}

populateFooter();
