/* LIN YU — content studio */
(function () {
  "use strict";

  var BASE = window.SITE_CONTENT || {};
  var DRAFT_KEY = "site-draft";
  var GH_KEY = "gh-config";
  var DEFAULT_GH = { owner: "gogo7676zy-gif", repo: "portfolio", branch: "main" };
  var state = mergeDefaults(clone(BASE), readDraft());
  var activeTab = "basic";
  var dirty = false;
  var saveTimer = null;
  var previewMap = {};
  var pendingUploads = {};
  var publishing = false;

  var panel = document.getElementById("panel");
  var saveState = document.getElementById("saveState");
  var toastEl = document.getElementById("toast");
  var settingsModal = document.getElementById("settingsModal");
  var ghStatus = document.getElementById("ghStatus");
  var publishBtn = document.getElementById("publishBtn");
  var tabs = Array.prototype.slice.call(document.querySelectorAll("#tabs button"));

  /* ---------- utils ---------- */

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function pad(n) { return String(n).padStart(2, "0"); }

  function readDraft() {
    try {
      var d = localStorage.getItem(DRAFT_KEY);
      return d ? JSON.parse(d) : null;
    } catch (e) { return null; }
  }

  function mergeDefaults(base, over) {
    if (Array.isArray(base)) return Array.isArray(over) ? over : base;
    if (base && typeof base === "object") {
      var out = {};
      Object.keys(base).forEach(function (k) {
        out[k] = mergeDefaults(base[k], over ? over[k] : undefined);
      });
      if (over && typeof over === "object") {
        Object.keys(over).forEach(function (k) {
          if (!(k in out)) out[k] = over[k];
        });
      }
      return out;
    }
    return over === undefined ? base : over;
  }

  function getPath(path) {
    return path.split(".").reduce(function (o, k) {
      return o == null ? undefined : o[k];
    }, state);
  }

  function setPath(path, value) {
    var parts = path.split(".");
    var o = state;
    for (var i = 0; i < parts.length - 1; i++) {
      var k = parts[i];
      if (o[k] == null) o[k] = /^\d+$/.test(parts[i + 1]) ? [] : {};
      o = o[k];
    }
    o[parts[parts.length - 1]] = value;
  }

  function getArray(name) {
    if (name === "paragraphs") return state.about.paragraphs;
    if (name === "stats") return state.about.stats;
    if (name === "socials") return state.contact.socials;
    return state[name];
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("is-show");
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove("is-show"); }, 3200);
  }

  function setStatus(text, cls) {
    saveState.textContent = text;
    saveState.className = "s-status" + (cls ? " " + cls : "");
  }

  function markDirty() {
    dirty = true;
    setStatus("草稿已保存 · 未发布", "is-dirty");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify(state)); } catch (e) {}
    }, 350);
  }

  /* ---------- form builders ---------- */

  function field(label, path, opts) {
    opts = opts || {};
    var v = getPath(path);
    var full = opts.full ? " s-field--full" : "";
    var hint = opts.hint ? '<span class="s-hint">' + opts.hint + "</span>" : "";

    if (opts.type === "textarea") {
      return '<div class="s-field' + full + '"><label>' + label + "</label><textarea rows=\"" +
        (opts.rows || 4) + '" data-path="' + path + '" placeholder="' + esc(opts.placeholder || "") +
        '">' + esc(v || "") + "</textarea>" + hint + "</div>";
    }

    if (opts.type === "select") {
      var options = (opts.options || []).map(function (o) {
        return '<option value="' + esc(o.value) + '"' + (o.value === v ? " selected" : "") + ">" + esc(o.label) + "</option>";
      }).join("");
      return '<div class="s-field' + full + '"><label>' + label + "</label><select data-path=\"" + path + '">' +
        options + "</select>" + hint + "</div>";
    }

    if (opts.type === "number") {
      return '<div class="s-field' + full + '"><label>' + label + "</label><input type=\"number\" data-path=\"" +
        path + '" value="' + esc(v == null ? "" : v) + '">' + hint + "</div>";
    }

    if (opts.type === "check") {
      return '<label class="s-check"><input type="checkbox" data-path="' + path + '"' + (v ? " checked" : "") + ">" +
        esc(opts.text || label) + "</label>";
    }

    return '<div class="s-field' + full + '"><label>' + label + "</label><input type=\"text\" data-path=\"" +
      path + '" value="' + esc(v == null ? "" : v) + '" placeholder="' + esc(opts.placeholder || "") + '">' + hint + "</div>";
  }

  function mediaField(label, path, kind) {
    var v = getPath(path) || "";
    var src = previewMap[path] || v;
    var preview = src
      ? (kind === "video"
          ? '<video src="' + esc(src) + '" muted playsinline preload="metadata"></video>'
          : '<img src="' + esc(src) + '" alt="">')
      : (kind === "video" ? "NO VIDEO" : "NO IMAGE");
    var action = kind === "video" ? "upload-video" : "upload-image";
    return '<div class="s-field s-field--full"><label>' + label + '</label><div class="s-media">' +
      '<div class="s-media-preview">' + preview + "</div>" +
      '<div class="s-media-body">' +
      '<input type="text" data-path="' + path + '" value="' + esc(v) + '" placeholder="' +
      (kind === "video" ? "assets/video/xxx.mp4" : "assets/img/xxx.webp") + '">' +
      '<div class="s-media-actions">' +
      '<button class="s-mini-btn" type="button" data-action="' + action + '" data-path="' + path + '">' +
      (kind === "video" ? "上传视频" : "上传图片") + "</button>" +
      (v ? '<button class="s-mini-btn" type="button" data-action="open-media" data-path="' + path + '">打开预览</button>' : "") +
      "</div><span class=\"s-hint\">" +
      (kind === "video"
        ? "视频会原样上传到 assets/video（建议小于 50MB）。上传后请勿刷新页面。"
        : "图片会压缩后上传到 assets/img。上传后请勿刷新页面，发布时一起提交。") +
      "</span></div></div></div>";
  }

  function cardHead(index, title, collection) {
    return '<div class="s-card-head"><span class="num">' + pad(index + 1) + "</span>" +
      "<h3>" + esc(title || "未命名") + "</h3>" +
      '<div class="s-card-actions">' +
      '<button class="s-icon-btn" type="button" data-action="move" data-collection="' + collection + '" data-index="' + index + '" data-dir="-1" title="上移">↑</button>' +
      '<button class="s-icon-btn" type="button" data-action="move" data-collection="' + collection + '" data-index="' + index + '" data-dir="1" title="下移">↓</button>' +
      '<button class="s-icon-btn is-danger" type="button" data-action="remove" data-collection="' + collection + '" data-index="' + index + '" title="删除">×</button>' +
      "</div></div>";
  }

  function head(kicker, title, count) {
    return '<div class="s-head"><div><span class="s-kicker">' + kicker + "</span><h1>" + title + "</h1></div>" +
      '<span class="s-count">' + (count || "") + "</span></div>";
  }

  /* ---------- tab renderers ---------- */

  function renderBasic() {
    return head("SETTINGS / 01", "基础信息", "品牌 · 首屏") +
      '<p class="s-sub">这里的修改会同步到首页首屏、页头与页脚。</p>' +
      '<div class="s-block"><div class="s-grid">' +
      field("品牌名 / BRAND", "brand", { placeholder: "LIN YU" }) +
      field("艺术家名 / NAME", "artistName", { placeholder: "林屿" }) +
      "</div></div>" +
      '<div class="s-block"><h2 class="s-block-title">首屏</h2><div class="s-grid">' +
      field("第一行标题", "hero.titleLine1", { full: true }) +
      field("第二行标题（斜体）", "hero.titleLine2", { full: true }) +
      field("左上小字", "hero.eyebrowLeft") +
      field("右上小字", "hero.eyebrowRight") +
      field("描述", "hero.desc", { full: true, type: "textarea", rows: 2 }) +
      field("描述强调", "hero.descStrong") +
      field("描述尾句", "hero.descTail") +
      field("滚动提示", "hero.scrollText") +
      mediaField("首屏背景图", "hero.image") +
      "</div></div>";
  }

  function renderWorks() {
    var list = state.works || [];
    var ratioOptions = [
      { value: "16 / 9", label: "横向 16:9" },
      { value: "4 / 3", label: "横向 4:3" },
      { value: "1 / 1", label: "方形 1:1" },
      { value: "3 / 4", label: "竖向 3:4" }
    ];
    var catOptions = (state.categories || []).map(function (c) {
      return { value: c.key, label: c.label + " / " + c.key };
    });

    var cards = list.map(function (w, i) {
      return '<div class="s-card">' + cardHead(i, w.title, "works") +
        '<div class="s-grid">' +
        field("中文标题", "works." + i + ".title") +
        field("英文 / EN", "works." + i + ".en") +
        field("分类", "works." + i + ".category", { type: "select", options: catOptions }) +
        field("年份", "works." + i + ".year") +
        field("作品信息（展签）", "works." + i + ".meta", { full: true, placeholder: "建筑摄影 · 2025 · 中画幅胶片" }) +
        mediaField("作品图片", "works." + i + ".image") +
        field("图片说明 / ALT", "works." + i + ".alt", { full: true }) +
        field("显示比例", "works." + i + ".ratio", { type: "select", options: ratioOptions }) +
        field("首页排序（越小越前）", "works." + i + ".homeOrder", { type: "number" }) +
        field("首页精选", "works." + i + ".featured", { type: "check", text: "在首页展示" }) +
        "</div></div>";
    }).join("");

    return head("WORKS / 02", "图片作品", list.length + " 件") +
      '<p class="s-sub">上传的新图片会在发布时一起提交到 GitHub。首页会按「精选 + 排序」取前 4 件。</p>' +
      cards +
      '<button class="s-add" type="button" data-action="add" data-collection="works">+ 添加作品</button>';
  }

  function renderFilms() {
    var list = state.films || [];
    var cards = list.map(function (f, i) {
      return '<div class="s-card">' + cardHead(i, f.title, "films") +
        '<div class="s-grid">' +
        field("中文标题", "films." + i + ".title") +
        field("英文 / EN", "films." + i + ".en") +
        field("分类标签", "films." + i + ".chip", { placeholder: "FILM 01 — 实验短片" }) +
        field("时长", "films." + i + ".duration", { placeholder: "00:08 / LOOP" }) +
        field("年份", "films." + i + ".year") +
        field("描述", "films." + i + ".desc", { full: true, type: "textarea", rows: 3 }) +
        mediaField("海报图", "films." + i + ".poster") +
        mediaField("视频文件", "films." + i + ".video", "video") +
        field("制作信息", "films." + i + ".credits", { full: true, type: "textarea", rows: 2, hint: "支持 HTML 换行 <br>" }) +
        "</div></div>";
    }).join("");

    return head("FILMS / 03", "视频作品", list.length + " 支") +
      '<p class="s-sub">首页只展示第一支影片，其余在视频作品页展示。</p>' +
      cards +
      '<button class="s-add" type="button" data-action="add" data-collection="films">+ 添加影片</button>';
  }

  function renderJournal() {
    var list = state.journal || [];
    var ratioOptions = [
      { value: "16 / 9", label: "横向 16:9" },
      { value: "4 / 3", label: "横向 4:3" },
      { value: "1 / 1", label: "方形 1:1" },
      { value: "3 / 4", label: "竖向 3:4" }
    ];
    var cards = list.map(function (e, i) {
      return '<div class="s-card">' + cardHead(i, e.title, "journal") +
        '<div class="s-grid">' +
        field("日期", "journal." + i + ".date", { placeholder: "2026.11.28" }) +
        field("分类", "journal." + i + ".category", { placeholder: "工作日志 / INSTALLATION" }) +
        field("中文标题", "journal." + i + ".title") +
        field("英文 / EN", "journal." + i + ".en") +
        '<div class="s-field s-field--full"><label>正文</label><textarea rows="6" data-body="journal.' + i + '.body">' +
        esc((e.body || []).join("\n\n")) + '</textarea><span class="s-hint">段落之间空一行分隔</span></div>' +
        '<div class="s-field s-field--full"><label>标签</label><input type="text" data-tags="journal.' + i + '.tags" value="' +
        esc((e.tags || []).join("，")) + '"><span class="s-hint">用逗号分隔</span></div>' +
        mediaField("配图", "journal." + i + ".image") +
        field("显示比例", "journal." + i + ".ratio", { type: "select", options: ratioOptions }) +
        field("置顶大图", "journal." + i + ".lead", { type: "check", text: "作为页面顶部的大图故事" }) +
        "</div></div>";
    }).join("");

    return head("JOURNAL / 04", "日常", list.length + " 篇") +
      '<p class="s-sub">正文用空行分段；标签用逗号分隔。置顶只保留一篇。</p>' +
      cards +
      '<button class="s-add" type="button" data-action="add" data-collection="journal">+ 添加记录</button>';
  }

  function renderAbout() {
    var paragraphs = (state.about.paragraphs || []).map(function (p, i) {
      return '<div class="s-field s-field--full"><label>段落 ' + pad(i + 1) + "</label>" +
        '<textarea rows="3" data-path="about.paragraphs.' + i + '">' + esc(p) + "</textarea>" +
        '<button class="s-mini-btn" type="button" data-action="remove-para" data-index="' + i + '" style="align-self:flex-start;margin-top:4px;">删除此段</button></div>';
    }).join("");

    var stats = (state.about.stats || []).map(function (s, i) {
      return '<div class="s-card"><div class="s-grid s-grid--3">' +
        field("数值", "about.stats." + i + ".value") +
        field("说明", "about.stats." + i + ".label", { full: true }) +
        '<div style="display:flex;align-items:flex-end;"><button class="s-mini-btn" type="button" data-action="remove-stat" data-index="' + i + '">删除</button></div>' +
        "</div></div>";
    }).join("");

    return head("ABOUT / 05", "关于", "") +
      '<div class="s-block"><h2 class="s-block-title">大标题</h2><div class="s-grid">' +
      field("第一段", "about.statementA") +
      field("强调词（斜体）", "about.statementB") +
      "</div></div>" +
      '<div class="s-block"><h2 class="s-block-title">正文段落</h2>' + paragraphs +
      '<button class="s-add" type="button" data-action="add-para">+ 添加段落</button></div>' +
      '<div class="s-block"><h2 class="s-block-title">工作室图片</h2><div class="s-grid">' +
      mediaField("图片", "about.image") +
      field("图片说明 / ALT", "about.imageAlt", { full: true }) +
      field("图注", "about.imageCaption") +
      field("坐标", "about.imageCoords") +
      "</div></div>" +
      '<div class="s-block"><h2 class="s-block-title">数字</h2>' + stats +
      '<button class="s-add" type="button" data-action="add-stat">+ 添加数字</button></div>';
  }

  function renderServices() {
    var services = (state.services || []).map(function (s, i) {
      return '<div class="s-card">' + cardHead(i, s.title, "services") +
        '<div class="s-grid">' +
        field("中文名称", "services." + i + ".title") +
        field("英文 / EN", "services." + i + ".en") +
        field("说明", "services." + i + ".desc", { full: true, type: "textarea", rows: 2 }) +
        "</div></div>";
    }).join("");

    return head("SERVICES / 06", "服务 / 客户", "") +
      '<div class="s-block"><h2 class="s-block-title">服务项目</h2>' + services +
      '<button class="s-add" type="button" data-action="add" data-collection="services">+ 添加服务</button></div>' +
      '<div class="s-block"><h2 class="s-block-title">合作品牌</h2>' +
      '<div class="s-field s-field--full"><label>品牌名称</label>' +
      '<textarea rows="3" data-csv="clients">' + esc((state.clients || []).join("，")) + "</textarea>" +
      '<span class="s-hint">用逗号分隔，按顺序展示。</span></div></div>';
  }

  function renderContact() {
    var socials = (state.contact.socials || []).map(function (s, i) {
      return '<div class="s-card">' + cardHead(i, s.label, "socials") +
        '<div class="s-grid s-grid--3">' +
        field("名称", "contact.socials." + i + ".label") +
        field("显示内容", "contact.socials." + i + ".value") +
        field("链接", "contact.socials." + i + ".href", { placeholder: "https://" }) +
        "</div></div>";
    }).join("");

    var nows = (state.now || []).map(function (col, i) {
      return '<div class="s-card"><div class="s-card-head"><span class="num">' + pad(i + 1) + "</span>" +
        "<h3>" + esc(col.label) + "</h3>" +
        '<div class="s-card-actions"><button class="s-icon-btn is-danger" type="button" data-action="remove-now" data-index="' + i + '">×</button></div></div>' +
        '<div class="s-grid">' +
        field("栏目名称", "now." + i + ".label") +
        '<div class="s-field s-field--full"><label>条目（每行一条）</label>' +
        '<textarea rows="4" data-lines="now.' + i + '.items">' + esc((col.items || []).join("\n")) + "</textarea></div>" +
        "</div></div>";
    }).join("");

    return head("CONTACT / 07", "联系", "") +
      '<div class="s-block"><h2 class="s-block-title">联系区</h2><div class="s-grid">' +
      field("标题第一行", "contact.title1") +
      field("标题第二行（斜体）", "contact.title2") +
      field("说明第一行", "contact.note1") +
      field("说明第二行", "contact.note2") +
      field("邮箱", "contact.email") +
      field("所在地", "contact.location") +
      "</div></div>" +
      '<div class="s-block"><h2 class="s-block-title">社交账号</h2>' + socials +
      '<button class="s-add" type="button" data-action="add" data-collection="socials">+ 添加账号</button></div>' +
      '<div class="s-block"><h2 class="s-block-title">日常页「最近在做的事」</h2>' + nows +
      '<button class="s-add" type="button" data-action="add-now">+ 添加栏目</button></div>';
  }

  var renderers = {
    basic: renderBasic,
    works: renderWorks,
    films: renderFilms,
    journal: renderJournal,
    about: renderAbout,
    services: renderServices,
    contact: renderContact
  };

  function render() {
    panel.innerHTML = renderers[activeTab]();
    tabs.forEach(function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-tab") === activeTab);
    });
  }

  /* ---------- structural actions ---------- */

  function today() {
    var d = new Date();
    return d.getFullYear() + "." + pad(d.getMonth() + 1) + "." + pad(d.getDate());
  }

  function defaultItem(collection) {
    if (collection === "works") {
      return {
        id: "w" + Date.now(),
        title: "新作品",
        en: "New Work",
        category: (state.categories[0] || {}).key || "image",
        year: String(new Date().getFullYear()),
        meta: "作品 · " + new Date().getFullYear(),
        image: "",
        alt: "",
        ratio: "4 / 3",
        featured: true,
        homeOrder: (state.works || []).length + 1
      };
    }
    if (collection === "films") {
      return {
        title: "新影像",
        en: "New Film",
        chip: "FILM " + pad((state.films || []).length + 1) + " — 短片",
        duration: "00:08 / LOOP",
        year: String(new Date().getFullYear()),
        poster: "",
        video: "",
        desc: "",
        credits: "DIRECTOR / DP — LIN YU<br>" + new Date().getFullYear() + " / SHANGHAI"
      };
    }
    if (collection === "journal") {
      return {
        date: today(),
        category: "日常 / STUDIO",
        title: "新的记录",
        en: "New Note",
        body: [""],
        tags: [],
        image: "",
        alt: "",
        ratio: "4 / 3",
        lead: false
      };
    }
    if (collection === "services") {
      return { title: "新服务", en: "New Service", desc: "" };
    }
    if (collection === "socials") {
      return { label: "WECHAT", value: "", href: "" };
    }
    return {};
  }

  function handleAction(action, btn) {
    var collection = btn.getAttribute("data-collection");
    var index = parseInt(btn.getAttribute("data-index"), 10);
    var list = collection ? getArray(collection) : null;

    if (action === "add") {
      if (!list) return;
      list.push(defaultItem(collection));
      markDirty(); render();
      return;
    }

    if (action === "remove") {
      if (!list || isNaN(index)) return;
      if (!confirm("确定删除这一项？")) return;
      list.splice(index, 1);
      markDirty(); render();
      return;
    }

    if (action === "move") {
      if (!list || isNaN(index)) return;
      var dir = parseInt(btn.getAttribute("data-dir"), 10);
      var to = index + dir;
      if (to < 0 || to >= list.length) return;
      var tmp = list[index];
      list[index] = list[to];
      list[to] = tmp;
      markDirty(); render();
      return;
    }

    if (action === "upload-image") {
      uploadMedia(btn.getAttribute("data-path"), "image");
      return;
    }

    if (action === "upload-video") {
      uploadMedia(btn.getAttribute("data-path"), "video");
      return;
    }

    if (action === "open-media") {
      var src = getPath(btn.getAttribute("data-path"));
      if (src) window.open(src, "_blank", "noopener");
      return;
    }

    if (action === "add-para") {
      state.about.paragraphs.push("");
      markDirty(); render();
      return;
    }

    if (action === "remove-para") {
      state.about.paragraphs.splice(index, 1);
      markDirty(); render();
      return;
    }

    if (action === "add-stat") {
      state.about.stats.push({ value: "00", label: "说明 / LABEL" });
      markDirty(); render();
      return;
    }

    if (action === "remove-stat") {
      state.about.stats.splice(index, 1);
      markDirty(); render();
      return;
    }

    if (action === "add-now") {
      state.now.push({ label: "新栏目", items: [] });
      markDirty(); render();
      return;
    }

    if (action === "remove-now") {
      state.now.splice(index, 1);
      markDirty(); render();
      return;
    }
  }

  /* ---------- file system ---------- */

  function pickFile(accept) {
    return new Promise(function (resolve) {
      var input = document.createElement("input");
      input.type = "file";
      input.accept = accept;
      input.style.display = "none";
      document.body.appendChild(input);
      input.addEventListener("change", function () {
        var f = input.files && input.files[0];
        document.body.removeChild(input);
        resolve(f || null);
      });
      input.click();
    });
  }

  function resizeImage(file, max) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        var scale = Math.min(1, (max || 1800) / Math.max(img.width, img.height));
        var w = Math.round(img.width * scale);
        var h = Math.round(img.height * scale);
        var canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        canvas.toBlob(function (blob) {
          URL.revokeObjectURL(url);
          blob ? resolve(blob) : reject(new Error("图片处理失败"));
        }, "image/jpeg", 0.86);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("无法读取图片"));
      };
      img.src = url;
    });
  }

  function mediaName(ext) {
    return "upload-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6) + "." + ext;
  }

  async function uploadMedia(path, kind) {
    var file = await pickFile(kind === "video" ? "video/mp4,video/quicktime,video/webm" : "image/*");
    if (!file) return;

    try {
      var blob;
      var name;
      var dirName;

      if (kind === "video") {
        var ext = (file.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "");
        name = mediaName(ext || "mp4");
        dirName = "assets/video";
        blob = file;
        if (blob.size > 90 * 1024 * 1024) {
          toast("视频太大，GitHub 单文件上限 100MB");
          return;
        }
      } else {
        name = mediaName("jpg");
        dirName = "assets/img";
        blob = await resizeImage(file, 1800);
      }

      var full = dirName + "/" + name;
      pendingUploads[full] = { blob: blob };
      previewMap[path] = URL.createObjectURL(blob);

      setPath(path, full);
      markDirty();
      render();
      toast("已加入待发布队列：" + full + "（发布后才会写入仓库）");
    } catch (err) {
      toast(err && err.message ? err.message : "上传失败");
    }
  }

  function contentFileText() {
    return "/* 由内容管理台保存 — " + new Date().toLocaleString("zh-CN") + " */\n" +
      "window.SITE_CONTENT = " + JSON.stringify(state, null, 2) + ";\n";
  }

  /* ---------- GitHub settings ---------- */

  function getConfig() {
    var c = {};
    try { c = JSON.parse(localStorage.getItem(GH_KEY) || "{}") || {}; } catch (e) { c = {}; }
    return {
      owner: String(c.owner || DEFAULT_GH.owner).trim(),
      repo: String(c.repo || DEFAULT_GH.repo).trim(),
      branch: String(c.branch || DEFAULT_GH.branch).trim(),
      token: String(c.token || "").trim()
    };
  }

  function setConfig(cfg) {
    try { localStorage.setItem(GH_KEY, JSON.stringify(cfg)); } catch (e) {}
  }

  function refreshGhStatus() {
    var c = getConfig();
    ghStatus.textContent = c.token
      ? "令牌已保存 · " + c.owner + "/" + c.repo + "@" + c.branch
      : "尚未保存令牌";
    ghStatus.className = "s-modal-status" + (c.token ? " is-ok" : "");
  }

  function openSettings() {
    var c = getConfig();
    document.getElementById("ghOwner").value = c.owner;
    document.getElementById("ghRepo").value = c.repo;
    document.getElementById("ghBranch").value = c.branch;
    var tok = document.getElementById("ghToken");
    tok.value = "";
    tok.placeholder = c.token ? "已保存 · 留空则保持不变" : "github_pat_...";
    refreshGhStatus();
    settingsModal.hidden = false;
  }

  function closeSettings() {
    settingsModal.hidden = true;
  }

  function saveSettings() {
    var owner = document.getElementById("ghOwner").value.trim();
    var repo = document.getElementById("ghRepo").value.trim();
    var branch = document.getElementById("ghBranch").value.trim() || "main";
    var input = document.getElementById("ghToken").value.trim();
    var token = input || getConfig().token;

    if (!owner || !repo) { toast("请填写 owner 与 repository"); return; }
    if (!token) { toast("请粘贴 GitHub 访问令牌"); return; }

    setConfig({ owner: owner, repo: repo, branch: branch, token: token });
    refreshGhStatus();
    closeSettings();
    updateReadyStatus();
    toast("GitHub 设置已保存（仅存于本机浏览器）");
  }

  function clearSettings() {
    if (!confirm("清除本机保存的 GitHub 令牌与设置？")) return;
    try { localStorage.removeItem(GH_KEY); } catch (e) {}
    document.getElementById("ghToken").value = "";
    refreshGhStatus();
    toast("已清除 GitHub 设置");
  }

  function updateReadyStatus() {
    if (publishing) return;
    var c = getConfig();
    if (!c.token) setStatus("请先设置 GitHub", "is-dirty");
    else if (dirty) setStatus("草稿 · 未发布", "is-dirty");
    else setStatus("就绪 · 未发布", "");
  }

  /* ---------- GitHub publish ---------- */

  function bytesToBase64(bytes) {
    var binary = "";
    var CHUNK = 0x8000;
    for (var i = 0; i < bytes.length; i += CHUNK) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    }
    return btoa(binary);
  }

  async function api(method, path, body) {
    var cfg = getConfig();
    var res = await fetch("https://api.github.com" + path, {
      method: method,
      headers: {
        "Authorization": "Bearer " + cfg.token,
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json"
      },
      body: body ? JSON.stringify(body) : undefined
    });

    if (!res.ok) {
      var msg = "";
      try { var data = await res.json(); msg = data.message || ""; } catch (e) {}
      if (res.status === 401) msg = "令牌无效或已过期";
      if (res.status === 403) msg = msg || "令牌权限不足，需要 Contents: write";
      if (res.status === 404) msg = "找不到仓库或分支，请检查 GitHub 设置";
      if (res.status === 409 || res.status === 422) msg = "远端已有新提交，请重试";
      throw new Error(msg || ("HTTP " + res.status));
    }
    return res.json();
  }

  async function createBlob(repoPath, bytes) {
    var data = await api("POST", repoPath + "/git/blobs", {
      content: bytesToBase64(bytes),
      encoding: "base64"
    });
    return data.sha;
  }

  async function publish() {
    if (publishing) return;
    var cfg = getConfig();
    if (!cfg.token) {
      openSettings();
      toast("请先填写 GitHub 设置");
      return;
    }

    publishing = true;
    publishBtn.disabled = true;
    publishBtn.textContent = "发布中…";

    try {
      saveDraftNow();
      var repoPath = "/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo);

      setStatus("正在读取仓库…", "is-dirty");
      var ref = await api("GET", repoPath + "/git/ref/heads/" + encodeURIComponent(cfg.branch));
      var headSha = ref.object.sha;
      var headCommit = await api("GET", repoPath + "/git/commits/" + headSha);
      var baseTree = headCommit.tree.sha;

      var tree = [];

      setStatus("正在上传 content.js…", "is-dirty");
      var contentBytes = new TextEncoder().encode(contentFileText());
      tree.push({
        path: "assets/data/content.js",
        mode: "100644",
        type: "blob",
        sha: await createBlob(repoPath, contentBytes)
      });

      var files = Object.keys(pendingUploads);
      for (var i = 0; i < files.length; i++) {
        setStatus("正在上传媒体 " + (i + 1) + " / " + files.length + "…", "is-dirty");
        var buf = await pendingUploads[files[i]].blob.arrayBuffer();
        tree.push({
          path: files[i],
          mode: "100644",
          type: "blob",
          sha: await createBlob(repoPath, new Uint8Array(buf))
        });
      }

      setStatus("正在提交…", "is-dirty");
      var newTree = await api("POST", repoPath + "/git/trees", {
        base_tree: baseTree,
        tree: tree
      });
      var newCommit = await api("POST", repoPath + "/git/commits", {
        message: "Update content — " + new Date().toLocaleString("zh-CN"),
        tree: newTree.sha,
        parents: [headSha]
      });
      await api("PATCH", repoPath + "/git/refs/heads/" + encodeURIComponent(cfg.branch), {
        sha: newCommit.sha,
        force: false
      });

      Object.keys(previewMap).forEach(function (k) {
        URL.revokeObjectURL(previewMap[k]);
      });
      pendingUploads = {};
      previewMap = {};
      dirty = false;
      saveDraftNow();
      setStatus("已发布 · 约 1 分钟上线", "is-saved");

      var siteUrl = "https://" + cfg.owner + ".github.io/" + cfg.repo + "/";
      toast("已发布，约 1 分钟上线：" + siteUrl);
      render();
    } catch (err) {
      setStatus("发布失败", "is-dirty");
      toast(err && err.message ? err.message : "发布失败");
    } finally {
      publishing = false;
      publishBtn.disabled = false;
      publishBtn.textContent = "发布到 GitHub";
    }
  }

  function exportFile() {
    var blob = new Blob([contentFileText()], { type: "text/javascript;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "content.js";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    toast("已下载 content.js，替换到 assets/data/ 后重新部署");
  }

  function saveDraftNow() {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function preview() {
    saveDraftNow();
    window.open("index.html?preview=1", "_blank", "noopener");
  }

  /* ---------- events ---------- */

  panel.addEventListener("input", function (e) {
    var el = e.target;

    var p = el.getAttribute("data-path");
    if (p) {
      var val = el.type === "checkbox" ? el.checked : el.value;
      setPath(p, val);
      if (/^journal\.\d+\.lead$/.test(p) && val === true) {
        state.journal.forEach(function (item, idx) {
          if ("journal." + idx + ".lead" !== p) item.lead = false;
        });
      }
      markDirty();
      if (/^journal\.\d+\.lead$/.test(p)) render();
    }

    var lines = el.getAttribute("data-lines");
    if (lines) {
      setPath(lines, el.value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean));
      markDirty();
    }

    var csv = el.getAttribute("data-csv");
    if (csv) {
      setPath(csv, el.value.split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean));
      markDirty();
    }

    var body = el.getAttribute("data-body");
    if (body) {
      setPath(body, el.value.split(/\n\s*\n/).map(function (s) { return s.trim(); }).filter(Boolean));
      markDirty();
    }

    var tags = el.getAttribute("data-tags");
    if (tags) {
      setPath(tags, el.value.split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean));
      markDirty();
    }
  });

  panel.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-action]");
    if (btn) {
      e.preventDefault();
      handleAction(btn.getAttribute("data-action"), btn);
    }
  });

  tabs.forEach(function (btn) {
    btn.addEventListener("click", function () {
      activeTab = btn.getAttribute("data-tab");
      render();
    });
  });

  document.getElementById("previewBtn").addEventListener("click", preview);
  document.getElementById("exportBtn").addEventListener("click", exportFile);
  publishBtn.addEventListener("click", publish);
  document.getElementById("settingsBtn").addEventListener("click", openSettings);
  document.getElementById("settingsClose").addEventListener("click", closeSettings);
  document.getElementById("ghSave").addEventListener("click", saveSettings);
  document.getElementById("ghClear").addEventListener("click", clearSettings);

  settingsModal.addEventListener("click", function (e) {
    if (e.target === settingsModal) closeSettings();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !settingsModal.hidden) closeSettings();
  });

  document.getElementById("resetBtn").addEventListener("click", function () {
    if (!confirm("放弃所有修改，恢复到线上版本？")) return;
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
    Object.keys(previewMap).forEach(function (k) { URL.revokeObjectURL(previewMap[k]); });
    state = clone(BASE);
    dirty = false;
    previewMap = {};
    pendingUploads = {};
    updateReadyStatus();
    setStatus("已恢复线上版本", "is-dirty");
    render();
    toast("已恢复线上版本");
  });

  document.getElementById("noticeClose").addEventListener("click", function () {
    document.getElementById("notice").classList.add("is-hidden");
  });

  window.addEventListener("beforeunload", function (e) {
    saveDraftNow();
    if (!dirty && !Object.keys(pendingUploads).length) return;
    e.preventDefault();
    e.returnValue = "";
  });

  /* ---------- init ---------- */

  (function init() {
    render();
    updateReadyStatus();
    if (JSON.stringify(state) !== JSON.stringify(BASE)) {
      toast("已载入上次的本地草稿");
    }
  })();
})();
