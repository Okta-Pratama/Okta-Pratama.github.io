// A value counts as "set" when it is a non-empty string that is not a TODO placeholder
// (or a leftover "#" / "unavailable.html" stand-in link).
function isSet(value) {
  if (typeof value !== "string") return false;
  const v = value.trim();
  return v !== "" && v !== "#" && v !== "unavailable.html" && !/^TODO/i.test(v);
}

const config = typeof siteConfig !== "undefined" ? siteConfig : {};

// Builds the href for a config key, or returns null when the value is not set.
function configHref(key) {
  const value = config[key];
  if (!isSet(value)) return null;
  switch (key) {
    case "email": return `mailto:${value}`;
    default: return value;
  }
}

// Fill text from config:   <span data-config-text="location">fallback</span>
// Wire links from config:  <a data-config-link="linkedin" hidden>…</a>
// Links stay hidden when their config value is empty or a TODO.
function applyConfig() {
  document.querySelectorAll("[data-config-text]").forEach(el => {
    const value = config[el.getAttribute("data-config-text")];
    if (isSet(value)) el.textContent = value;
  });

  document.querySelectorAll("[data-config-link]").forEach(el => {
    const key = el.getAttribute("data-config-link");
    const href = configHref(key);
    if (!href) {
      el.hidden = true;
      return;
    }
    el.href = href;
    if (key === "cvUrl") {
      // Only show "Download CV" once the PDF actually exists in the repo
      fetch(href, { method: "HEAD" })
        .then(res => { el.hidden = !res.ok; })
        .catch(() => { el.hidden = true; });
    } else {
      el.hidden = false;
    }
  });

  // Copy button next to the email address, for visitors without a mail app
  const copyBtn = document.getElementById("copy-email");
  if (copyBtn && isSet(config.email) && navigator.clipboard) {
    const label = copyBtn.querySelector("span");
    let resetTimer;
    copyBtn.hidden = false;
    copyBtn.addEventListener("click", () => {
      navigator.clipboard.writeText(config.email)
        .then(() => { label.textContent = "Copied"; })
        .catch(() => { label.textContent = "Failed"; })
        .finally(() => {
          clearTimeout(resetTimer);
          resetTimer = setTimeout(() => { label.textContent = "Copy"; }, 2000);
        });
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  applyConfig();

  // Footer year (HTML holds a fallback year for when JS is off)
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Order form: posts to the function that forwards messages to Telegram
  const orderForm = document.getElementById("order-form");
  if (orderForm && isSet(config.orderEndpoint)) {
    const submitBtn = orderForm.querySelector('[type="submit"]');
    const status = orderForm.querySelector(".order-status");
    orderForm.hidden = false;
    orderForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (submitBtn.disabled) return;
      submitBtn.disabled = true;
      submitBtn.textContent = "Sending…";
      status.textContent = "";
      try {
        const res = await fetch(config.orderEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(Object.fromEntries(new FormData(orderForm))),
          signal: AbortSignal.timeout(20000)
        });
        if (res.ok) {
          orderForm.reset();
          status.textContent = "Message sent. Thank you, I'll get back to you.";
        } else if (res.status === 429) {
          status.textContent = "Too many messages in a short time. Please try again later or email me.";
        } else {
          throw new Error(`HTTP ${res.status}`);
        }
      } catch (err) {
        // The typed text stays in the form
        status.textContent = `Your message wasn't sent. Please try again or email ${config.email}.`;
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Send message";
      }
    });
  }

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Local clock in MY timezone (not the visitor's), e.g. "14:05 WIB (GMT+7)".
  // The element is hidden in the HTML, so nothing shows if JavaScript is off.
  const timeEl = document.getElementById("time");
  if (timeEl) {
    try {
      const formatter = new Intl.DateTimeFormat("en-GB", {
        timeZone: config.timezone || "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      });
      const label = isSet(config.timezoneLabel) ? ` ${config.timezoneLabel}` : "";
      const updateTime = () => {
        timeEl.textContent = `${formatter.format(new Date())}${label}`;
      };
      updateTime();
      timeEl.hidden = false;
      timeEl.setAttribute("title", "My local time");
      setInterval(updateTime, 15000);
    } catch (err) {
      timeEl.hidden = true;
    }
  }
  const hamburger = document.getElementById("hamburger");
  const listMenu = document.getElementById("list-menu");
  const siteHeader = document.getElementById("site-header");
  // Mobile menu toggle
  function closeMenu() {
    hamburger && hamburger.classList.remove('active');
    hamburger && hamburger.setAttribute('aria-expanded','false');
    listMenu && listMenu.classList.remove('active');
    siteHeader && siteHeader.classList.remove('is-open');
  }

  hamburger && hamburger.addEventListener('click', (e) => {
    const active = hamburger.classList.toggle('active');
    hamburger.setAttribute('aria-expanded', String(active));
    if (listMenu) listMenu.classList.toggle('active', active);
    if (siteHeader) siteHeader.classList.toggle('is-open', active);
  });

  document.addEventListener('click', (e) => {
    if (siteHeader && !siteHeader.contains(e.target)) closeMenu();
  });

  // Close the mobile menu with Escape and return focus to the toggle
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && listMenu && listMenu.classList.contains('active')) {
      closeMenu();
      hamburger && hamburger.focus();
    }
  });

  // Smooth scroll + close mobile menu on link click
  const menuLinks = document.querySelectorAll('.menu');
  menuLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const target = document.querySelector(link.getAttribute('href'));
      if (target) target.scrollIntoView({behavior: prefersReducedMotion ? 'auto' : 'smooth'});
      closeMenu();
      // A mouse click should not leave a focus ring behind; keyboard users keep theirs
      if (e.detail > 0) link.blur();
    });
  });

  // Header: full bar at the top, pill after scrolling; the indicator follows the current section
  const indicator = document.querySelector('.nav-indicator');
  const sections = [...document.querySelectorAll('section[id], footer[id]')];
  if (siteHeader && indicator && sections.length) {
    const updateHeader = () => {
      siteHeader.classList.toggle('is-compact', window.scrollY > 40);

      const line = window.innerHeight * 0.45;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const current = atBottom
        ? sections[sections.length - 1]
        : sections.filter(s => s.getBoundingClientRect().top <= line).pop() || sections[0];

      let activeLink = null;
      menuLinks.forEach(link => {
        const isActive = link.getAttribute('href') === `#${current.id}`;
        link.classList.toggle('active', isActive);
        if (isActive) {
          activeLink = link;
          link.setAttribute('aria-current', 'location');
        } else {
          link.removeAttribute('aria-current');
        }
      });

      // Sections without a menu link (What I Do) simply hide the indicator
      indicator.style.opacity = activeLink ? '1' : '0';
      if (activeLink) {
        indicator.style.left = `${activeLink.offsetLeft}px`;
        indicator.style.width = `${activeLink.offsetWidth}px`;
      }
    };

    let queued = false;
    const queueUpdate = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        updateHeader();
      });
    };
    window.addEventListener('scroll', queueUpdate, { passive: true });
    window.addEventListener('resize', queueUpdate);
    if (document.fonts) document.fonts.ready.then(updateHeader);
    updateHeader();
  }

  // Dark Mode Toggle
  const themeToggle = document.getElementById("theme-toggle");
  const themeIcon = document.getElementById("theme-icon");
  const htmlEl = document.documentElement;
  
  const savedTheme = localStorage.getItem("theme") || "light";
  if (savedTheme === "dark") {
    htmlEl.setAttribute("data-theme", "dark");
    if(themeIcon) themeIcon.classList.replace("fa-moon-o", "fa-sun-o");
    if(themeToggle) themeToggle.setAttribute("aria-pressed", "true");
  }

  themeToggle && themeToggle.addEventListener("click", () => {
    const isDark = htmlEl.getAttribute("data-theme") === "dark";
    if (isDark) {
      htmlEl.removeAttribute("data-theme");
      localStorage.setItem("theme", "light");
      if(themeIcon) themeIcon.classList.replace("fa-sun-o", "fa-moon-o");
      themeToggle.setAttribute("aria-pressed", "false");
    } else {
      htmlEl.setAttribute("data-theme", "dark");
      localStorage.setItem("theme", "dark");
      if(themeIcon) themeIcon.classList.replace("fa-moon-o", "fa-sun-o");
      themeToggle.setAttribute("aria-pressed", "true");
    }
  });

  // Load Projects from projects.js data
  const projectsContainer = document.getElementById("projects-container");
  if (projectsContainer && typeof projectsData !== 'undefined') {
    projectsData.forEach((proj) => {
      projectsContainer.appendChild(createProjectCard(proj));
    });
    initFilters();
  }

  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  // Project card image:
  //   config.autoScreenshot = true  -> screenshot of liveUrl first, own "image" as fallback
  //   config.autoScreenshot = false -> own "image" first, screenshot only when "image" is empty
  //   nothing available             -> "Preview coming soon" placeholder
  // Screenshots come from WordPress mShots (free, no API key). The first request for a
  // new URL can take up to a minute; after that mShots serves a cached screenshot.
  function projectImageSources(proj) {
    const shot = isSet(proj.liveUrl) && /^https?:\/\//i.test(proj.liveUrl)
      ? `https://s.wordpress.com/mshots/v1/${encodeURIComponent(proj.liveUrl)}?w=1280&h=720`
      : null;
    const own = isSet(proj.image) ? proj.image : null;
    const ordered = config.autoScreenshot === false ? [own, shot] : [shot, own];
    return ordered.filter(Boolean);
  }

  function createProjectCard(proj) {
    const categories = Array.isArray(proj.category) ? proj.category : [proj.category];

    // Cards are NOT given data-aos: AOS only tracks elements that exist when it
    // initialises, so injected cards stayed at opacity 0 forever.
    const card = createEl("article", "project-card bento-card");
    card.setAttribute("data-category", categories.join(" ").toLowerCase());

    const figure = createEl("figure", "project-figure");
    const showPlaceholder = () => {
      figure.textContent = "";
      figure.classList.add("project-figure--empty");
      figure.appendChild(createEl("span", "project-placeholder", "Preview coming soon"));
    };

    const sources = projectImageSources(proj);
    if (sources.length) {
      const img = document.createElement("img");
      img.src = sources.shift();
      img.alt = `Screenshot of ${proj.title}`;
      img.loading = "lazy";
      img.decoding = "async";
      img.width = 1600;
      img.height = 900;
      // mShots answers with a 400x300 "generating" image until the screenshot is
      // ready, so retry a few times before giving up on it
      let retries = 0;
      img.addEventListener("load", () => {
        const generating = img.src.includes("s.wordpress.com/mshots/") &&
          img.naturalWidth === 400 && img.naturalHeight === 300;
        if (!generating) return;
        if (retries < 6) {
          retries++;
          setTimeout(() => {
            img.src = img.src.replace(/&retry=\d+$/, "") + `&retry=${retries}`;
          }, 5000);
        } else if (sources.length) {
          img.src = sources.shift();
        }
      });
      img.addEventListener("error", () => {
        if (sources.length) img.src = sources.shift();
        else showPlaceholder();
      });
      figure.appendChild(img);
    } else {
      showPlaceholder();
    }
    card.appendChild(figure);

    const body = createEl("div", "project-body");
    body.appendChild(createEl("h3", "project-title", proj.title));
    if (isSet(proj.subtitle)) body.appendChild(createEl("div", "project-subtitle", proj.subtitle));
    if (isSet(proj.description)) body.appendChild(createEl("p", "project-desc", proj.description));

    const tech = createEl("div", "project-tech");
    (proj.tech || []).filter(Boolean).forEach(t => {
      tech.appendChild(createEl("span", "bento-pill", t));
      tech.appendChild(document.createTextNode(" "));
    });
    body.appendChild(tech);

    const actions = createEl("div", "project-actions");
    [
      { url: proj.liveUrl, label: "Live Demo", icon: "fa-external-link" },
      { url: proj.repoUrl, label: "Source Code", icon: "fa-github" }
    ].forEach(({ url, label, icon }) => {
      if (!isSet(url)) return;
      const a = createEl("a", "project-btn");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.setAttribute("aria-label", `${label}: ${proj.title} (opens in a new tab)`);
      const i = createEl("i", `fa ${icon}`);
      i.setAttribute("aria-hidden", "true");
      a.append(i, ` ${label}`);
      actions.appendChild(a);
    });
    if (actions.children.length) body.appendChild(actions);

    card.appendChild(body);
    return card;
  }

  function initFilters() {
    const MAX_VISIBLE = 6;
    const filterBtns = document.querySelectorAll(".filter-btn");
    const projectCards = document.querySelectorAll(".project-card");
    const showMoreContainer = document.getElementById("show-more-container");
    const showMoreBtn = document.getElementById("show-more-btn");
    let maxVisible = MAX_VISIBLE;
    let currentFilter = "all";

    const cardMatches = (card, filter) =>
      filter === "all" || card.getAttribute("data-category").split(" ").includes(filter);

    // Hide filter tabs that have no projects
    filterBtns.forEach(btn => {
      const filter = btn.getAttribute("data-filter");
      const hasProjects = [...projectCards].some(card => cardMatches(card, filter));
      btn.hidden = !hasProjects;
    });

    function applyFilter() {
      let visibleCount = 0;
      let totalMatch = 0;

      projectCards.forEach(card => {
        if (cardMatches(card, currentFilter)) {
          totalMatch++;
          card.hidden = visibleCount >= maxVisible;
          if (!card.hidden) visibleCount++;
        } else {
          card.hidden = true;
        }
      });

      if (showMoreContainer) showMoreContainer.hidden = totalMatch <= maxVisible;
    }

    if (showMoreBtn) {
      showMoreBtn.addEventListener("click", () => {
        maxVisible = Infinity;
        applyFilter();
      });
    }

    filterBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        filterBtns.forEach(b => {
          b.classList.remove("active");
          b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-pressed", "true");
        currentFilter = btn.getAttribute("data-filter");
        maxVisible = MAX_VISIBLE;
        applyFilter();
      });
    });

    applyFilter();
  }
});

if (typeof AOS !== "undefined") {
  // disable: AOS removes its hidden starting state, so content is visible without animation
  AOS.init({ once: true, disable: () => window.matchMedia("(prefers-reduced-motion: reduce)").matches });
}
