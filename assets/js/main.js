/* LIN YU — interactions */
(function () {
  "use strict";

  var body = document.body;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Header ---------- */
  var header = document.querySelector(".site-header");
  var onScroll = function () {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 20);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- Mobile menu ---------- */
  var toggle = document.querySelector(".menu-toggle");
  var nav = document.getElementById("nav");
  var closeMenu = function () {
    if (!toggle || !nav) return;
    toggle.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    nav.classList.remove("is-open");
    header.classList.remove("is-menu-open");
    body.classList.remove("is-locked");
  };

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = !nav.classList.contains("is-open");
      toggle.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("is-open", open);
      header.classList.toggle("is-menu-open", open);
      body.classList.toggle("is-locked", open);
    });
    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", closeMenu);
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 860) closeMenu();
    });
  }

  /* ---------- Reveal on scroll ---------- */
  var revealEls = document.querySelectorAll("[data-reveal]");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    revealEls.forEach(function (el, i) {
      el.style.transitionDelay = (i % 4) * 0.07 + "s";
      io.observe(el);
    });
  } else {
    revealEls.forEach(function (el) {
      el.classList.add("is-visible");
    });
  }

  /* ---------- Cursor ---------- */
  var cursor = document.querySelector(".cursor");
  if (cursor && window.matchMedia("(pointer: fine)").matches) {
    var cx = -100, cy = -100, tx = -100, ty = -100;
    window.addEventListener("mousemove", function (e) {
      tx = e.clientX;
      ty = e.clientY;
    });
    (function loop() {
      cx += (tx - cx) * 0.18;
      cy += (ty - cy) * 0.18;
      cursor.style.transform = "translate3d(" + cx + "px," + cy + "px,0)";
      requestAnimationFrame(loop);
    })();
    document.addEventListener("mouseover", function (e) {
      if (e.target.closest("a, button, .filter")) cursor.classList.add("is-hover");
    });
    document.addEventListener("mouseout", function (e) {
      if (e.target.closest("a, button, .filter")) cursor.classList.remove("is-hover");
    });
  }

  /* ---------- Hero parallax ---------- */
  var heroImg = document.querySelector(".hero-media img");
  if (heroImg && !reduceMotion) {
    var ticking = false;
    window.addEventListener(
      "scroll",
      function () {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () {
          var y = Math.min(window.scrollY, window.innerHeight);
          heroImg.style.transform = "scale(1.08) translate3d(0," + y * 0.16 + "px,0)";
          ticking = false;
        });
      },
      { passive: true }
    );
  }

  /* ---------- Gallery filters ---------- */
  var filters = document.querySelectorAll(".filter");
  var items = document.querySelectorAll(".g-item");
  var emptyMsg = document.getElementById("galleryEmpty");

  filters.forEach(function (btn) {
    btn.addEventListener("click", function () {
      filters.forEach(function (b) { b.classList.remove("is-active"); });
      btn.classList.add("is-active");
      var cat = btn.getAttribute("data-filter");
      var count = 0;
      items.forEach(function (item) {
        var show = cat === "all" || item.getAttribute("data-cat") === cat;
        item.hidden = !show;
        if (show) count++;
      });
      if (emptyMsg) emptyMsg.hidden = count > 0;
    });
  });

  /* ---------- Lightbox ---------- */
  var lightbox = document.getElementById("lightbox");
  var lbImg = lightbox ? lightbox.querySelector(".lb-stage img") : null;
  var lbCaption = lightbox ? lightbox.querySelector(".lb-caption h3") : null;
  var lbMeta = lightbox ? lightbox.querySelector(".lb-caption p") : null;
  var lbClose = lightbox ? lightbox.querySelector(".lb-close") : null;
  var lbPrev = lightbox ? lightbox.querySelector(".lb-prev") : null;
  var lbNext = lightbox ? lightbox.querySelector(".lb-next") : null;
  var lbItems = [];
  var lbIndex = 0;

  function visibleLightboxItems() {
    return Array.prototype.filter.call(
      document.querySelectorAll("[data-lightbox]"),
      function (el) { return el.offsetParent !== null; }
    );
  }

  function renderLightbox() {
    var el = lbItems[lbIndex];
    if (!el || !lbImg) return;
    lbImg.src = el.getAttribute("href") || el.getAttribute("data-src") || "";
    lbImg.alt = el.getAttribute("data-title") || "";
    lbCaption.innerHTML =
      (el.getAttribute("data-title") || "") +
      (el.getAttribute("data-en") ? " <em>" + el.getAttribute("data-en") + "</em>" : "");
    lbMeta.textContent = (el.getAttribute("data-meta") || "") + " — " + (lbIndex + 1) + " / " + lbItems.length;
  }

  function openLightbox(el) {
    if (!lightbox) return;
    lbItems = visibleLightboxItems();
    lbIndex = lbItems.indexOf(el);
    if (lbIndex < 0) lbIndex = 0;
    renderLightbox();
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    body.classList.add("is-locked");
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    body.classList.remove("is-locked");
  }

  function stepLightbox(dir) {
    if (!lbItems.length) return;
    lbIndex = (lbIndex + dir + lbItems.length) % lbItems.length;
    renderLightbox();
  }

  document.querySelectorAll("[data-lightbox]").forEach(function (el) {
    el.addEventListener("click", function (e) {
      e.preventDefault();
      openLightbox(el);
    });
  });

  if (lbClose) lbClose.addEventListener("click", closeLightbox);
  if (lbPrev) lbPrev.addEventListener("click", function () { stepLightbox(-1); });
  if (lbNext) lbNext.addEventListener("click", function () { stepLightbox(1); });
  if (lightbox) {
    lightbox.addEventListener("click", function (e) {
      if (e.target === lightbox) closeLightbox();
    });
  }

  /* ---------- Video modal ---------- */
  var videoModal = document.getElementById("videoModal");
  var modalVideo = document.getElementById("modalVideo");
  var vmClose = videoModal ? videoModal.querySelector(".vm-close") : null;
  var vmTitle = videoModal ? videoModal.querySelector(".video-meta strong") : null;
  var vmMeta = videoModal ? videoModal.querySelector(".video-meta span") : null;

  function openVideo(trigger) {
    if (!videoModal || !modalVideo) return;
    var src = trigger.getAttribute("data-video");
    modalVideo.src = src;
    modalVideo.loop = true;
    if (vmTitle) vmTitle.textContent = trigger.getAttribute("data-title") || "";
    if (vmMeta) vmMeta.textContent = trigger.getAttribute("data-meta") || "";
    videoModal.classList.add("is-open");
    videoModal.setAttribute("aria-hidden", "false");
    body.classList.add("is-locked");
    var playPromise = modalVideo.play();
    if (playPromise && playPromise.catch) playPromise.catch(function () {});
  }

  function closeVideo() {
    if (!videoModal || !modalVideo) return;
    modalVideo.pause();
    modalVideo.removeAttribute("src");
    modalVideo.load();
    videoModal.classList.remove("is-open");
    videoModal.setAttribute("aria-hidden", "true");
    body.classList.remove("is-locked");
  }

  document.querySelectorAll("[data-video]").forEach(function (el) {
    el.addEventListener("click", function (e) {
      e.preventDefault();
      openVideo(el);
    });
  });

  if (vmClose) vmClose.addEventListener("click", closeVideo);
  if (videoModal) {
    videoModal.addEventListener("click", function (e) {
      if (e.target === videoModal) closeVideo();
    });
  }

  /* ---------- Keyboard ---------- */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (lightbox && lightbox.classList.contains("is-open")) closeLightbox();
      if (videoModal && videoModal.classList.contains("is-open")) closeVideo();
      closeMenu();
    }
    if (lightbox && lightbox.classList.contains("is-open")) {
      if (e.key === "ArrowLeft") stepLightbox(-1);
      if (e.key === "ArrowRight") stepLightbox(1);
    }
  });

  /* ---------- Copy email ---------- */
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-copy");
      var done = function () {
        var original = "复制邮箱 COPY";
        btn.textContent = "已复制 ✓";
        setTimeout(function () { btn.textContent = original; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(function () {});
      } else {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); done(); } catch (err) {}
        document.body.removeChild(ta);
      }
    });
  });
})();
