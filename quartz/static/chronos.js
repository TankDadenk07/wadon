(function () {
  const COLOR_MAP = {
    purple: "#9b5de5",
    cyan: "#00bbf9",
    orange: "#f3722c",
    red: "#e63946",
    green: "#2ec4b6",
    blue: "#3a86ff",
    yellow: "#ffbe0b",
    pink: "#f15bb5",
    gray: "#8e8e93",
    grey: "#8e8e93",
  };

  function resolveColor(token) {
    if (!token) return "#8e8e93";
    const key = token.toLowerCase();
    if (COLOR_MAP[key]) return COLOR_MAP[key];
    if (/^[0-9a-f]{3,6}$/i.test(token)) return `#${token}`;
    return "#8e8e93";
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function parseChronosDate(str) {
    if (!str) return null;
    const clean = str.trim();
    if (!clean) return null;
    const neg = clean.startsWith("-");
    const parts = (neg ? clean.slice(1) : clean).split("-").map(Number);
    const year = (neg ? -1 : 1) * (parts[0] || 0);
    const month = parts[1] || 0;
    const day = parts[2] || 0;
    return {
      sortKey: year * 10000 + month * 100 + day,
      raw: clean,
    };
  }

  // Divide "Titolo | Descrizione" ignorando eventuali "|" dentro [[Nota|Alias]]
  function splitTitleAndDesc(text) {
    let bracketDepth = 0;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === "[" && text[i + 1] === "[") {
        bracketDepth++;
        i++;
      } else if (text[i] === "]" && text[i + 1] === "]" && bracketDepth > 0) {
        bracketDepth--;
        i++;
      } else if (text[i] === "|" && bracketDepth === 0) {
        return {
          title: text.slice(0, i).trim(),
          description: text.slice(i + 1).trim(),
        };
      }
    }
    return { title: text.trim(), description: "" };
  }

  function parseChronosBlock(rawText) {
    const lines = rawText.split(/\r?\n/);
    const items = [];
    const periods = [];

    for (const rawLine of lines) {
      const line = rawLine.replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
      if (!line || line.startsWith(">")) continue;

      // Periodi / Ere: @ [inizio~fine] #colore Titolo | Descrizione opzionale
      const periodMatch = line.match(
        /^@\s*\[([^\]]+)\]\s*(?:#([a-zA-Z0-9_-]+)\s*)?(.+)$/
      );
      if (periodMatch) {
        const rangeParts = periodMatch[1].split("~");
        const start = parseChronosDate(rangeParts[0]);
        const end = rangeParts[1] ? parseChronosDate(rangeParts[1]) : null;
        if (!start) continue;

        const { title, description } = splitTitleAndDesc(periodMatch[3]);
        const periodObj = {
          type: "period",
          start,
          end,
          hasTilde: periodMatch[1].includes("~"),
          color: resolveColor(periodMatch[2]),
          title,
          description,
        };
        items.push(periodObj);
        periods.push(periodObj);
        continue;
      }

      // Eventi singoli (accetta -, –, —, −, *): - [data] #colore_opzionale Titolo | Descrizione
      const eventMatch = line.match(
        /^[-–—−*•]\s*\[([^\]]+)\]\s*(?:#([a-zA-Z0-9_-]+)\s*)?(.+)$/
      );
      if (eventMatch) {
        const rangeParts = eventMatch[1].split("~");
        const start = parseChronosDate(rangeParts[0]);
        const end = rangeParts[1] ? parseChronosDate(rangeParts[1]) : null;
        if (!start) continue;

        const { title, description } = splitTitleAndDesc(eventMatch[3]);
        items.push({
          type: "event",
          start,
          end,
          explicitColor: eventMatch[2] ? resolveColor(eventMatch[2]) : null,
          title,
          description,
        });
        continue;
      }

      console.warn("[Chronos] Riga non riconosciuta:", line);
    }

    // Ordina cronologicamente (a parità di data, il periodo precede l'evento)
    items.sort((a, b) => {
      if (a.start.sortKey !== b.start.sortKey) {
        return a.start.sortKey - b.start.sortKey;
      }
      if (a.type !== b.type) {
        return a.type === "period" ? -1 : 1;
      }
      return 0;
    });

    // Colora automaticamente gli eventi che ricadono dentro l'intervallo di un'era
    for (const item of items) {
      if (item.type !== "event") continue;
      if (item.explicitColor) {
        item.color = item.explicitColor;
        continue;
      }
      const matchingPeriod = periods.find((p) => {
        const afterStart = item.start.sortKey >= p.start.sortKey;
        const beforeEnd = p.end ? item.start.sortKey <= p.end.sortKey : p.hasTilde;
        return afterStart && beforeEnd;
      });
      item.color = matchingPeriod ? matchingPeriod.color : "#8e8e93";
    }

    return items;
  }

  function renderChronosTimelines() {
    const codeBlocks = document.querySelectorAll(
      'pre > code.language-chronos, pre[data-language="chronos"] > code, code[data-language="chronos"]'
    );

    codeBlocks.forEach((codeEl) => {
      const wrapper =
        codeEl.closest("figure[data-rehype-pretty-code-figure]") ||
        codeEl.closest("pre");
      if (!wrapper || wrapper.dataset.chronosRendered) return;
      wrapper.dataset.chronosRendered = "true";

      const items = parseChronosBlock(codeEl.textContent || "");
      if (!items.length) return;

      const container = document.createElement("div");
      container.className = "wadon-chronos";

      container.innerHTML = items
        .map((item) => {
          if (item.type === "period") {
            const rangeLabel = item.end
              ? `${escapeHtml(item.start.raw)} → ${escapeHtml(item.end.raw)}`
              : item.hasTilde
              ? `${escapeHtml(item.start.raw)} → in corso`
              : escapeHtml(item.start.raw);

            return `
              <div class="chronos-period" style="--era-color: ${item.color};">
                <div class="chronos-period-header">
                  <span class="chronos-period-badge">${rangeLabel}</span>
                  <span class="chronos-period-title">${escapeHtml(item.title)}</span>
                </div>
                ${
                  item.description
                    ? `<div class="chronos-period-desc">${escapeHtml(item.description)}</div>`
                    : ""
                }
              </div>
            `;
          }

          const dateLabel = item.end
            ? `${escapeHtml(item.start.raw)} → ${escapeHtml(item.end.raw)}`
            : escapeHtml(item.start.raw);

          return `
            <div class="chronos-event" style="--event-color: ${item.color};">
              <div class="chronos-dot"></div>
              <div class="chronos-card">
                <div class="chronos-date">${dateLabel}</div>
                <div class="chronos-title">${escapeHtml(item.title)}</div>
                ${
                  item.description
                    ? `<div class="chronos-desc">${escapeHtml(item.description)}</div>`
                    : ""
                }
              </div>
            </div>
          `;
        })
        .join("");

      wrapper.replaceWith(container);
    });
  }

  document.addEventListener("nav", renderChronosTimelines);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderChronosTimelines);
  } else {
    renderChronosTimelines();
  }
})();