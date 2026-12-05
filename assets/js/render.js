/* LIN YU — content rendering
   Reads window.SITE_CONTENT. Supports ?preview=1 with a local draft
   saved by the studio editor. */
(function () {
  "use strict";

  var hasPreviewParam = /(\?|&)preview=1(&|$)/.test(location.search);
  var draftMode = false;
  try {
    if (hasPreviewParam) {
      localStorage.setItem("site-preview-until", String(Date.now() + 30 * 60 * 1000));
    }
    var previewUntil = parseInt(localStorage.getItem("site-preview-until") || "0", 10);
    if (previewUntil > Date.now()) draftMode = true;
  } catch (e) {}

  var C = window.SITE_CONTENT || {};
  if (draftMode) {
    try {
      var draft = localStorage.getItem("site-draft");
      if (draft) C = JSON.parse(draft);
    } catch (e) {}
  }
  window.SITE = C;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function get(path) {
    return path.split(".").reduce(function (o, k) {
      return o == null ? undefined : o[k];
    }, C);
  }

  function categoryLabel(key) {
    var found = (C.categories || []).filter(function (c) { return c.key === key; })[0];
    return found ? found.label : key;
  }

  /* ---------- Scalar text bindings ---------- */
  document.querySelectorAll("[data-bind]").forEach(function (el) {
    var v = get(el.getAttribute("data-bind"));
    if (v != null) el.textContent = v;
  });
  document.querySelectorAll("[data-bind-src]").forEach(function (el) {
    var v = get(el.getAttribute("data-bind-src"));
    if (v) el.setAttribute("src", v);
  });
  document.querySelectorAll("[data-bind-alt]").forEach(function (el) {
    var v = get(el.getAttribute("data-bind-alt"));
    if (v != null) el.setAttribute("alt", v);
  });
  document.querySelectorAll("[data-bind-href]").forEach(function (el) {
    var v = get(el.getAttribute("data-bind-href"));
    if (v) el.setAttribute("href", v);
  });

  var brandEls = document.querySelectorAll("[data-brand]");
  brandEls.forEach(function (el) {
    el.innerHTML = esc(C.brand || "LIN YU") + '<sup>®</sup>';
  });

  var emailLink = document.querySelector("[data-email-link]");
  if (emailLink && C.contact && C.contact.email) {
    emailLink.setAttribute("href", "mailto:" + C.contact.email);
  }

  /* ---------- Services ---------- */
  var servicesEl = document.getElementById("servicesList");
  if (servicesEl) {
    servicesEl.innerHTML = (C.services || []).map(function (s, i) {
      return (
        '<div class="service-row" data-reveal>' +
        '<span class="idx">' + pad(i + 1) + "</span>" +
        "<h3>" + esc(s.title) + " <em>" + esc(s.en) + "</em></h3>" +
        "<p>" + esc(s.desc) + "</p>" +
        '<svg width="15" height="15" viewBox="0 0 13 13" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M1 12 12 1M4 1h8v8"/></svg>' +
        "</div>"
      );
    }).join("");
  }

  /* ---------- Clients ---------- */
  var clientsEl = document.getElementById("clientsInner");
  if (clientsEl) {
    clientsEl.innerHTML =
      '<span class="clients-label">SELECTED CLIENTS / 合作品牌与机构</span>' +
      (C.clients || []).map(function (c) { return "<span>" + esc(c) + "</span>"; }).join("");
  }

  /* ---------- About ---------- */
  var aboutCopy = document.getElementById("aboutCopy");
  if (aboutCopy) {
    aboutCopy.innerHTML = (C.about && C.about.paragraphs || [])
      .map(function (p) { return "<p>" + esc(p) + "</p>"; })
      .join("");
  }
  var statsEl = document.getElementById("aboutStats");
  if (statsEl) {
    statsEl.innerHTML = (C.about && C.about.stats || []).map(function (s) {
      return '<div class="stat"><strong>' + esc(s.value) + "</strong><span>" + esc(s.label) + "</span></div>";
    }).join("");
  }

  /* ---------- Contact rows ---------- */
  var rowsEl = document.getElementById("contactRows");
  if (rowsEl) {
    var ct = C.contact || {};
    var rows = [];
    rows.push(
      '<div class="row"><span>EMAIL</span><button class="copy-btn" type="button" data-copy="' +
      esc(ct.email || "") + '">复制邮箱 COPY</button></div>'
    );
    (ct.socials || []).forEach(function (s) {
      rows.push(
        '<div class="row"><span>' + esc(s.label) + "</span>" +
        '<a href="' + esc(s.href || "#") + '">' + esc(s.value) + "</a></div>"
      );
    });
    if (ct.location) {
      rows.push('<div class="row"><span>LOCATION</span><span>' + esc(ct.location) + "</span></div>");
    }
    if (ct.status) {
      rows.push('<div class="row"><span>STATUS</span><span>' + esc(ct.status) + "</span></div>");
    }
    rowsEl.innerHTML = rows.join("");
  }

  /* ---------- Home selected works ---------- */
  var homeWorks = document.getElementById("homeWorks");
  if (homeWorks) {
    var featured = (C.works || []).filter(function (w) { return w.featured; })
      .sort(function (a, b) { return (a.homeOrder || 99) - (b.homeOrder || 99); });
    (C.works || []).forEach(function (w) {
      if (featured.length < 4 && !w.featured) featured.push(w);
    });
    featured = featured.slice(0, 4);
    homeWorks.innerHTML = featured.map(function (w, i) {
      return (
        '<a class="work-card" href="' + esc(w.image) + '" data-lightbox' +
        ' data-title="' + esc(w.title) + '" data-en="' + esc(w.en) + '"' +
        ' data-meta="' + esc(w.meta) + '" data-reveal>' +
        '<div class="work-media" style="aspect-ratio:' + esc(w.ratio || "4 / 3") + '">' +
        '<img src="' + esc(w.image) + '" alt="' + esc(w.alt || w.title) + '" loading="lazy"></div>' +
        '<div class="work-caption"><span class="idx">' + pad(i + 1) + "</span>" +
        "<h3>" + esc(w.title) + " <em>" + esc(w.en) + "</em></h3>" +
        '<span class="year">' + esc(w.year) + "</span></div></a>"
      );
    }).join("");
  }

  /* ---------- Home film banner ---------- */
  var homeFilm = document.getElementById("homeFilm");
  if (homeFilm && (C.films || []).length) {
    var f = C.films[0];
    homeFilm.innerHTML =
      '<img src="' + esc(f.poster) + '" alt="' + esc(f.title) + " 影片画面" + '" loading="lazy">' +
      '<span class="film-banner-top"><span>VIDEO WORK — ' + esc(f.year) + "</span>" +
      "<span>" + esc(f.duration) + "</span></span>" +
      '<div class="film-banner-bottom"><div>' +
      "<h3>" + esc(f.en.toUpperCase()) + "</h3>" +
      "<p>《" + esc(f.title) + "》— " + esc(f.desc) + "</p>" +
      '</div><span class="play-circle" aria-hidden="true">' +
      '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.5v11l9-5.5-9-5.5Z"/></svg>' +
      "</span></div>";
    homeFilm.setAttribute("data-video", f.video);
    homeFilm.setAttribute("data-title", f.title + " / " + f.en);
    homeFilm.setAttribute("data-meta", "实验短片 · " + f.year + " · " + f.duration);
    homeFilm.setAttribute("href", "#");
  }

  /* ---------- Gallery ---------- */
  var galleryGrid = document.getElementById("galleryGrid");
  if (galleryGrid) {
    galleryGrid.innerHTML = (C.works || []).map(function (w) {
      return (
        '<a class="g-item" href="' + esc(w.image) + '" data-lightbox' +
        ' data-cat="' + esc(w.category) + '" data-title="' + esc(w.title) + '"' +
        ' data-en="' + esc(w.en) + '" data-meta="' + esc(w.meta) + '" data-reveal>' +
        '<figure class="work-media" style="aspect-ratio:' + esc(w.ratio || "4 / 3") + '">' +
        '<img src="' + esc(w.image) + '" alt="' + esc(w.alt || w.title) + '" loading="lazy"></figure>' +
        "<figcaption><h3>" + esc(w.title) + " <em>" + esc(w.en) + "</em></h3>" +
        '<span class="meta">' + esc(categoryLabel(w.category)) + " · " + esc(w.year) + "</span></figcaption></a>"
      );
    }).join("");

    var filtersEl = document.getElementById("galleryFilters");
    if (filtersEl) {
      var counts = {};
      (C.works || []).forEach(function (w) {
        counts[w.category] = (counts[w.category] || 0) + 1;
      });
      var filterHtml = '<button class="filter is-active" type="button" data-filter="all">全部 ' +
        pad((C.works || []).length) + "</button>";
      (C.categories || []).forEach(function (c) {
        if (!counts[c.key]) return;
        filterHtml += '<button class="filter" type="button" data-filter="' + esc(c.key) + '">' +
          esc(c.label) + " " + pad(counts[c.key]) + "</button>";
      });
      filtersEl.innerHTML = filterHtml;
    }
  }

  /* ---------- Films ---------- */
  var filmList = document.getElementById("filmList");
  if (filmList) {
    filmList.innerHTML = (C.films || []).map(function (f) {
      return (
        '<article class="film-card" data-reveal>' +
        '<a class="film-frame" href="#" data-video="' + esc(f.video) + '"' +
        ' data-title="' + esc(f.title) + " / " + esc(f.en) + '"' +
        ' data-meta="' + esc(f.chip) + " · " + esc(f.year) + " · " + esc(f.duration) + '"' +
        ' aria-label="播放《' + esc(f.title) + '》">' +
        '<img src="' + esc(f.poster) + '" alt="' + esc(f.title) + ' 影片画面" loading="lazy">' +
        '<span class="film-chip">' + esc(f.chip) + "</span>" +
        '<span class="film-duration">' + esc(f.duration) + "</span>" +
        '<span class="play-circle" aria-hidden="true"><svg viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.5v11l9-5.5-9-5.5Z"/></svg></span>' +
        "</a>" +
        '<div class="film-info"><div><h3>' + esc(f.title) + " <em>" + esc(f.en) + "</em></h3>" +
        "<p>" + esc(f.desc) + "</p></div>" +
        '<div class="credits">' + f.credits + "</div></div></article>"
      );
    }).join("");
  }

  /* ---------- Journal ---------- */
  var journalLead = document.getElementById("journalLead");
  var journalList = document.getElementById("journalList");
  if (journalLead && journalList) {
    var entries = C.journal || [];
    var lead = entries.filter(function (e) { return e.lead; })[0] || entries[0];
    var rest = entries.filter(function (e) { return e !== lead; });

    function entryMedia(e) {
      return (
        '<a class="entry-media" href="' + esc(e.image) + '" data-lightbox' +
        ' data-title="' + esc(e.title) + '" data-en="' + esc(e.en) + '"' +
        ' data-meta="' + esc(e.category) + " · " + esc(e.date) + '">' +
        '<img src="' + esc(e.image) + '" alt="' + esc(e.alt || e.title) + '" loading="lazy"></a>'
      );
    }

    if (lead) {
      journalLead.innerHTML =
        entryMedia(lead) +
        '<div class="entry-body"><div class="entry-head"><span>' + esc(lead.date) + "</span>" +
        '<span class="cat">' + esc(lead.category) + "</span></div>" +
        "<h3>" + esc(lead.title) + " <em>" + esc(lead.en) + "</em></h3>" +
        (lead.body || []).map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("") +
        '<div class="tags">' + (lead.tags || []).map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</div></div>";
    }

    journalList.innerHTML = rest.map(function (e) {
      return (
        '<article class="entry" data-reveal>' +
        entryMedia(e) +
        '<div class="entry-head"><span>' + esc(e.date) + "</span>" +
        '<span class="cat">' + esc(e.category) + "</span></div>" +
        "<h3>" + esc(e.title) + " <em>" + esc(e.en) + "</em></h3>" +
        (e.body || []).map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("") +
        '<div class="tags">' + (e.tags || []).map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</div>" +
        "</article>"
      );
    }).join("");
  }

  /* ---------- Now ---------- */
  var nowGrid = document.getElementById("nowGrid");
  if (nowGrid) {
    nowGrid.innerHTML = (C.now || []).map(function (col) {
      return (
        '<div class="now-item"><span class="mono">' + esc(col.label) + "</span><ul>" +
        (col.items || []).map(function (item, i) {
          return "<li><span>" + pad(i + 1) + "</span>" + esc(item) + "</li>";
        }).join("") +
        "</ul></div>"
      );
    }).join("");
  }

  /* ---------- Counts ---------- */
  var pageCount = document.getElementById("pageCount");
  if (pageCount) {
    var page = document.body.getAttribute("data-page");
    if (page === "gallery") pageCount.textContent = pad((C.works || []).length) + " WORKS / 点击查看大图";
    if (page === "films") pageCount.textContent = pad((C.films || []).length) + " FILMS / 00:08 LOOP";
    if (page === "journal") pageCount.textContent = pad((C.journal || []).length) + " ENTRIES / 2026";
  }

  /* ---------- Preview badge ---------- */
  if (draftMode) {
    var badge = document.createElement("div");
    badge.className = "preview-badge";
    badge.innerHTML = '<span>预览模式 · 未发布</span><button type="button">退出预览</button>';
    badge.querySelector("button").addEventListener("click", function () {
      try { localStorage.removeItem("site-preview-until"); } catch (e) {}
      location.href = location.pathname;
    });
    document.body.appendChild(badge);
  }
})();
