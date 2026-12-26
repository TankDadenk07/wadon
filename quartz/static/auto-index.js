(function () {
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
      if (!cleanSlug || cleanSlug === "index") continue;

      var entry = data[keys[i]];
      var parts = cleanSlug.split("/");
      var folder = parts.length > 1 ? parts.slice(0, -1).join(" / ") : "Generale";
      var rawName = parts[parts.length - 1];
      var title =
        entry && typeof entry === "object" && entry.title
          ? entry.title
          : rawName.replace(/-/g, " ");

      var href =
        rawName === "index"
          ? "/wadon/" + parts.slice(0, -1).map(encodeURIComponent).join("/") + "/"
          : "/wadon/" + parts.map(encodeURIComponent).join("/");

      if (!groups[folder]) groups[folder] = [];
      groups[folder].push({ title: title, href: href });
    }

    var folderNames = Object.keys(groups).sort(function (a, b) {
      if (a === "Generale") return -1;
      if (b === "Generale") return 1;
      return a.localeCompare(b, "it");
    });

    if (!folderNames.length) {
      container.textContent = "Nessuna pagina trovata.";
      return;
    }

    var fragment = document.createDocumentFragment();

    for (var j = 0; j < folderNames.length; j++) {
      var folderName = folderNames[j];
      var heading = document.createElement("h3");
      heading.textContent = folderName;
      fragment.appendChild(heading);

      var list = document.createElement("ul");
      var items = groups[folderName].sort(function (a, b) {
        return a.title.localeCompare(b.title, "it");
      });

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
