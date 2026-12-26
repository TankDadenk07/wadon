(function () {
  // Cartelle da escludere dall'indice (in minuscolo, con "-" al posto degli spazi)
  var EXCLUDED_FOLDERS = ["tags"];

  // Ordine personalizzato dei file: scrivi i titoli così come compaiono nell'indice.
  // Maiuscole/minuscole non contano. Tutto ciò che non è in lista resta sotto in ordine alfabetico.
  var CUSTOM_ORDER = [
    "Piaga degli Spettri",
    "Ristrutturazione",
    "Pre-Guerra",
    "La Grande Guerra",
    "Progresso Tecnologico"
  ];

  var LOWERCASE_WORDS = {
    di: true, del: true, dello: true, della: true, dei: true, degli: true, delle: true,
    da: true, dal: true, dallo: true, dalla: true, dai: true, dagli: true, dalle: true,
    in: true, nel: true, nello: true, nella: true, nei: true, negli: true, nelle: true,
    su: true, sul: true, sullo: true, sulla: true, sui: true, sugli: true, sulle: true,
    a: true, al: true, allo: true, alla: true, ai: true, agli: true, alle: true,
    per: true, con: true, tra: true, fra: true, e: true, ed: true, o: true,
    il: true, lo: true, la: true, i: true, gli: true, le: true,
    un: true, uno: true, una: true
  };

  function getCustomIndex(title) {
    var normalized = String(title || "").trim().toLowerCase();
    for (var i = 0; i < CUSTOM_ORDER.length; i++) {
      if (String(CUSTOM_ORDER[i]).trim().toLowerCase() === normalized) {
        return i;
      }
    }
    return -1;
  }

  function compareItems(a, b) {
    var idxA = getCustomIndex(a.title);
    var idxB = getCustomIndex(b.title);

    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.title.localeCompare(b.title, "it");
  }

  function formatSegmentFromSlug(segment) {
    var decoded;
    try {
      decoded = decodeURIComponent(segment);
    } catch (e) {
      decoded = segment;
    }
    var words = decoded.replace(/[-_]+/g, " ").trim().split(/\s+/);
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (!w) continue;
      var lower = w.toLowerCase();
      if (i > 0 && LOWERCASE_WORDS[lower]) {
        words[i] = lower;
      } else {
        words[i] = lower.charAt(0).toUpperCase() + lower.slice(1);
      }
    }
    return words.join(" ");
  }

  function extractFolderInfo(entry, folderParts) {
    // Usa filePath se presente in contentIndex.json per preservare maiuscole, spazi e accenti originali
    if (entry && typeof entry === "object" && typeof entry.filePath === "string") {
      var cleanPath = entry.filePath
        .replace(/\\/g, "/")
        .replace(/^\/+/, "")
        .replace(/^content\//i, "");
      var pathParts = cleanPath.split("/");
      if (pathParts.length - 1 === folderParts.length && pathParts.length > 1) {
        return {
          label: pathParts.slice(0, -1).join(" / "),
          fromFilePath: true
        };
      }
    }
    // Fallback: formatta lo slug sostituendo "-" con spazi e applicando le maiuscole
    return {
      label: folderParts.map(formatSegmentFromSlug).join(" / "),
      fromFilePath: false
    };
  }

  async function renderAutoIndex() {
    var container = document.getElementById("wadon-auto-index");
    if (!container || container.dataset.indexLoaded) return;
    container.dataset.indexLoaded = "true";

    var data;
    try {
      var res = await fetch("/wadon/static/contentIndex.json", { cache: "no-cache" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      data = await res.json();
    } catch (err) {
      delete container.dataset.indexLoaded;
      container.textContent = "Impossibile caricare l'indice automatico (" + err.message + ").";
      return;
    }

    var groups = {};
    var keys = Object.keys(data);

    for (var i = 0; i < keys.length; i++) {
      var cleanSlug = keys[i].replace(/^\/+|\/+$/g, "");
      if (!cleanSlug || cleanSlug.toLowerCase() === "index") continue;

      var parts = cleanSlug.split("/");
      // Salta le cartelle escluse (es. tags / Indice Etichette)
      if (EXCLUDED_FOLDERS.indexOf(parts[0].toLowerCase()) !== -1) continue;

      var entry = data[keys[i]];
      var rawName = parts[parts.length - 1];
      var folderParts = parts.length > 1 ? parts.slice(0, -1) : [];
      var folderKey = folderParts.length ? folderParts.join("/") : "__root__";

      var folderInfo = folderParts.length
        ? extractFolderInfo(entry, folderParts)
        : { label: "Generale", fromFilePath: true };

      var title =
        entry && typeof entry === "object" && entry.title
          ? entry.title
          : formatSegmentFromSlug(rawName);

      var href =
        rawName === "index"
          ? "/wadon/" + parts.slice(0, -1).map(encodeURIComponent).join("/") + "/"
          : "/wadon/" + parts.map(encodeURIComponent).join("/");

      if (!groups[folderKey]) {
        groups[folderKey] = {
          label: folderInfo.label,
          fromFilePath: folderInfo.fromFilePath,
          items: []
        };
      } else if (!groups[folderKey].fromFilePath && folderInfo.fromFilePath) {
        groups[folderKey].label = folderInfo.label;
        groups[folderKey].fromFilePath = true;
      }

      groups[folderKey].items.push({ title: title, href: href });
    }

    var folderKeys = Object.keys(groups).sort(function (a, b) {
      if (a === "__root__") return -1;
      if (b === "__root__") return 1;
      return groups[a].label.localeCompare(groups[b].label, "it");
    });

    if (!folderKeys.length) {
      container.textContent = "Nessuna pagina trovata.";
      return;
    }

    var fragment = document.createDocumentFragment();

    for (var j = 0; j < folderKeys.length; j++) {
      var group = groups[folderKeys[j]];
      var heading = document.createElement("h3");
      heading.className = "auto-index-folder";
      heading.textContent = group.label;
      fragment.appendChild(heading);

      var list = document.createElement("ul");
      var items = group.items.sort(compareItems);

      for (var k = 0; k < items.length; k++) {
        var li = document.createElement("li");
        var link = document.createElement("a");
        link.className = "internal";
        link.href = items[k].href;
        link.textContent = items[k].title;
        li.appendChild(link);
        list.appendChild(li);
      }

      fragment.appendChild(list);
    }

    container.textContent = "";
    container.appendChild(fragment);
  }

  document.addEventListener("nav", renderAutoIndex);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderAutoIndex);
  } else {
    renderAutoIndex();
  }
})();
