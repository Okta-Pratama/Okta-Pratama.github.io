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
  // Mobile menu: covers the whole screen, so the page behind it can't be reached meanwhile
  function setMenu(open) {
    hamburger && hamburger.classList.toggle('active', open);
    hamburger && hamburger.setAttribute('aria-expanded', String(open));
    listMenu && listMenu.classList.toggle('active', open);
    siteHeader && siteHeader.classList.toggle('is-open', open);
    document.querySelectorAll('main, .footer-modern').forEach(el => { el.inert = open; });
  }
  const closeMenu = () => setMenu(false);
  // Turning a phone or widening the window brings back the normal header
  window.matchMedia("(min-width: 721px)").addEventListener("change", closeMenu);

  hamburger && hamburger.addEventListener('click', (e) => {
    setMenu(!hamburger.classList.contains('active'));
    if (e.detail > 0) hamburger.blur(); // no focus ring after a tap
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
      closeMenu();
      const target = document.querySelector(link.getAttribute('href'));
      if (target) target.scrollIntoView({behavior: prefersReducedMotion ? 'auto' : 'smooth'});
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
  // Small screens hide the toggle and stay light, so an old choice can't get stuck there
  const canToggle = themeToggle && themeToggle.getClientRects().length > 0;
  if (savedTheme === "dark" && canToggle) {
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

  // Services: one is open at a time. Wide screens open it on hover too; small screens
  // work as an accordion, where tapping the open one closes it.
  const offers = [...document.querySelectorAll(".offer")];
  const wideOffers = window.matchMedia("(min-width: 900px)");
  const openOffer = (target) => offers.forEach(offer => {
    const open = offer === target;
    offer.classList.toggle("is-open", open);
    offer.querySelector("button").setAttribute("aria-expanded", String(open));
  });
  offers.forEach(offer => {
    const button = offer.querySelector("button");
    button.addEventListener("click", () => {
      const close = !wideOffers.matches && offer.classList.contains("is-open");
      openOffer(close ? null : offer);
    });
    // The short wait lets the pointer cross other titles on its way to the panel
    let wait;
    button.addEventListener("pointerenter", e => {
      if (e.pointerType === "mouse" && wideOffers.matches) wait = setTimeout(openOffer, 90, offer);
    });
    button.addEventListener("pointerleave", () => clearTimeout(wait));

    // Layers in the picture follow the pointer at different depths
    const panel = offer.querySelector(".offer-panel");
    panel.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse") return;
      const box = panel.getBoundingClientRect();
      panel.style.setProperty("--px", ((e.clientX - box.left) / box.width - 0.5).toFixed(3));
      panel.style.setProperty("--py", ((e.clientY - box.top) / box.height - 0.5).toFixed(3));
    });
    panel.addEventListener("pointerleave", () => {
      panel.style.removeProperty("--px");
      panel.style.removeProperty("--py");
    });
  });
  // Left alone, the wide layout moves on by itself. The timing is the CSS progress line,
  // which pauses under the pointer. The accordion stays put: it would push the page around.
  const offerList = document.querySelector(".offers");
  if (offerList && "IntersectionObserver" in window &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    new IntersectionObserver(entries => {
      offerList.classList.toggle("is-auto", entries[entries.length - 1].isIntersecting);
    }, { threshold: 0.5 }).observe(offerList);
    offerList.addEventListener("animationend", e => {
      if (e.animationName !== "offer-progress") return;
      openOffer(offers[(offers.findIndex(o => o.classList.contains("is-open")) + 1) % offers.length]);
    });
  }

  // The wide layout always shows a panel
  wideOffers.addEventListener("change", () => {
    if (wideOffers.matches && !offers.some(o => o.classList.contains("is-open"))) openOffer(offers[0]);
  });

  // Load Projects from projects.js data
  const projectsContainer = document.getElementById("projects-container");
  if (projectsContainer && typeof projectsData !== 'undefined') {
    projectsData.forEach((proj) => {
      projectsContainer.appendChild(createProjectCard(proj));
    });
    initFilters();

    // Touch screens have no hover: show the screens while the card is mid-screen
    if (window.matchMedia("(hover: none)").matches && "IntersectionObserver" in window) {
      const observer = new IntersectionObserver(entries => {
        entries.forEach(e => e.target.parentElement.classList.toggle("is-showing", e.isIntersecting));
      }, { rootMargin: "-35% 0px -35% 0px" });
      document.querySelectorAll(".project-figure").forEach(f => observer.observe(f));
    }
  }

  // Footer: picking a need changes the heading and prepares the message
  const needs = [...document.querySelectorAll(".need")];
  const footer = document.getElementById("footer");
  const needWord = document.getElementById("need-word");
  const writeBtn = document.getElementById("write-btn");
  const orderMessage = document.getElementById("order-message");
  if (needs.length && footer && needWord && writeBtn) {
    let draft = ""; // what we last put in the form, so typed text is never replaced
    const showNeed = (word, tint) => {
      const next = createEl("span", "", `${word}.`);
      const old = needWord.lastElementChild;
      if (old.textContent === next.textContent) return;
      needWord.querySelectorAll(".is-leaving").forEach(el => el.remove());
      if (prefersReducedMotion) {
        old.remove();
      } else {
        next.className = "is-entering";
        old.className = "is-leaving";
        old.addEventListener("animationend", () => old.remove());
      }
      needWord.append(next);
      footer.style.setProperty("--need", tint || "");
    };
    const prepare = (word) => {
      const text = word ? `I need a ${word}.` : "I have an idea I would like to build.";
      const subject = word ? `${word[0].toUpperCase()}${word.slice(1)} project` : "Project idea";
      const email = isSet(config.email) ? config.email : "oktxip@gmail.com";
      writeBtn.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`Hi Okta,\n\n${text}\n\n`)}`;
      document.getElementById("write-label").textContent = `Email me about your ${word || "idea"}`;
      if (orderMessage && [draft, ""].includes(orderMessage.value)) {
        draft = word ? `${text} ` : "";
        orderMessage.value = draft;
      }
    };
    prepare("");

    // Runs through the options once when the footer arrives, then rests on "idea"
    let tour = 0;
    const stopTour = () => { clearTimeout(tour); tour = -1; };
    const runTour = (i) => {
      const need = needs[i];
      needs.forEach(n => n.classList.toggle("is-shown", n === need));
      showNeed(need ? need.dataset.word : "idea", need && need.dataset.tint);
      tour = need ? setTimeout(runTour, 1500, i + 1) : -1;
    };
    if (!prefersReducedMotion && "IntersectionObserver" in window) {
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        observer.disconnect();
        if (tour !== -1) tour = setTimeout(runTour, 1400, 0);
      }, { threshold: 0.6 });
      observer.observe(needWord);
    }

    needs.forEach(need => need.addEventListener("click", () => {
      stopTour();
      const on = need.getAttribute("aria-pressed") !== "true";
      needs.forEach(n => {
        n.classList.remove("is-shown");
        n.setAttribute("aria-pressed", String(on && n === need));
      });
      showNeed(on ? need.dataset.word : "idea", on && need.dataset.tint);
      prepare(on ? need.dataset.word : "");
    }));
  }

  // Clicking the staff badge turns it over; letting go after a drag does not
  const staffBadge = document.querySelector(".staff-badge");
  const turnBadge = (back = !staffBadge.classList.contains("is-flipped")) => {
    staffBadge.classList.toggle("is-flipped", back);
    staffBadge.setAttribute("aria-pressed", String(back));
  };
  if (staffBadge) {
    let from = null;
    staffBadge.addEventListener("pointerdown", e => { from = [e.clientX, e.clientY]; });
    staffBadge.addEventListener("click", e => {
      if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6) return;
      turnBadge();
    });
    staffBadge.addEventListener("keydown", e => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      turnBadge();
    });
  }

  if (!prefersReducedMotion) {
    initReveal();
    initBadge();
    initSignature();
    if (window.matchMedia("(hover: hover)").matches) {
      initCardTilt();
      initHeroDrift();
    }
  }

  // Sections come in as they are scrolled to. The hidden state is only added here,
  // so everything stays visible without JavaScript or with reduced motion.
  function initReveal() {
    if (!("IntersectionObserver" in window)) return;

    // Big headings rise word by word
    document.querySelectorAll(".section-title").forEach(title => {
      const words = title.textContent.trim().split(/\s+/);
      title.textContent = "";
      words.forEach((word, i) => {
        const line = createEl("span", "word");
        const inner = createEl("span", "", word);
        inner.style.setProperty("--d", `${i * 90}ms`);
        line.appendChild(inner);
        title.append(line, i < words.length - 1 ? " " : "");
      });
      title.classList.add("reveal-words");
    });

    // Split in the HTML already, because one of its words changes
    document.querySelector(".footer-heading")?.classList.add("reveal-words");

    const items = document.querySelectorAll(
      ".stack-subtitle, .offer, .tool-rows > div, .workplace-text, .workplace-status, .workplace .project-btn, .filter-btn, .project-card, " +
      ".need, .footer-sub, .write-btn, .footer-email, .order-form, .footer-links"
    );
    items.forEach(el => el.classList.add("reveal"));

    const observer = new IntersectionObserver(entries => {
      // Items that appear together follow one another
      entries.filter(e => e.isIntersecting).forEach((e, i) => {
        e.target.style.setProperty("--d", `${Math.min(i * 60, 720)}ms`);
        e.target.classList.add("is-in");
        observer.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".reveal, .reveal-words").forEach(el => observer.observe(el));
  }

  // The big name behind the footer heading: letters rise one by one, and glow faintly near the pointer
  function initSignature() {
    const signature = document.querySelector(".signature");
    if (!signature || !("IntersectionObserver" in window)) return;
    const letters = [...signature.textContent.trim()].map((char, i) => {
      const letter = createEl("span", "", char === " " ? "\u00a0" : char);
      letter.style.setProperty("--d", `${i * 45}ms`);
      letter.classList.toggle("is-space", char === " ");
      return letter;
    });
    signature.replaceChildren(...letters);
    signature.classList.add("is-waiting");
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      observer.disconnect();
      signature.classList.replace("is-waiting", "is-in");
    }, { threshold: 0.3 });
    observer.observe(signature);

    signature.parentElement.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse") return;
      letters.forEach(letter => {
        const box = letter.getBoundingClientRect();
        const near = Math.max(0, 1 - Math.abs(e.clientX - box.left - box.width / 2) / (signature.offsetWidth * 0.2));
        letter.style.setProperty("--near", near.toFixed(3));
      });
    });
    signature.parentElement.addEventListener("pointerleave", () =>
      letters.forEach(letter => letter.style.removeProperty("--near")));
  }

  // The staff badge is a pendulum: it drops in, passing pointers push it, and it can be
  // dragged and let go. Only runs while it moves.
  function initBadge() {
    const lanyard = document.querySelector(".lanyard");
    const badge = lanyard && lanyard.querySelector(".staff-badge");
    if (!badge || !("IntersectionObserver" in window)) return;
    const MAX = 38;
    let angle = 0, speed = 0, frame = 0, last = 0, drag = null;

    const draw = () => {
      lanyard.style.setProperty("--swing", `${angle.toFixed(2)}deg`);
      badge.style.setProperty("--shine", (angle * 5).toFixed(1));
    };
    const step = now => {
      const dt = Math.min((now - last) / 1000, 0.032);
      last = now;
      if (drag) {
        speed = (drag.target - angle) * 14;
      } else {
        speed += (-angle * 22 - speed * 1.5) * dt;
      }
      angle = Math.max(-MAX, Math.min(MAX, angle + speed * dt));
      const still = !drag && Math.abs(angle) < 0.05 && Math.abs(speed) < 0.1;
      if (still) angle = speed = 0;
      draw();
      frame = still ? 0 : requestAnimationFrame(step);
    };
    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };

    // Angle from the point the strap hangs from to the pointer
    const pointerAngle = e => {
      const box = lanyard.parentElement.getBoundingClientRect();
      const pivotX = box.left + lanyard.offsetLeft + lanyard.offsetWidth / 2;
      const pivotY = lanyard.offsetParent.getBoundingClientRect().top + lanyard.offsetTop;
      return -Math.atan2(e.clientX - pivotX, Math.max(e.clientY - pivotY, 80)) * 180 / Math.PI;
    };
    badge.addEventListener("pointerdown", e => {
      if (e.button) return;
      badge.setPointerCapture(e.pointerId);
      drag = { offset: angle - pointerAngle(e), target: angle };
      wake();
    });
    badge.addEventListener("pointermove", e => {
      if (drag && drag.ghost) return;
      if (drag) {
        drag.target = Math.max(-MAX, Math.min(MAX, pointerAngle(e) + drag.offset));
      } else if (e.pointerType === "mouse") {
        speed = Math.max(-60, Math.min(60, speed - e.movementX * 0.9));
        wake();
      }
    });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(type =>
      badge.addEventListener(type, () => { drag = null; }));

    // The ghost cursor swings the badge now and then, and steps aside for a real visitor
    const ghost = document.querySelector(".ghost");
    const wide = window.matchMedia("(min-width: 768px)");
    let run = 0, timer = 0, visible = false, busy = false, turns = 0;
    let at = null; // ghost position, measured from where the strap hangs
    const place = (x, y) => {
      at = [x, y];
      ghost.style.transform = `translate(${(lanyard.offsetLeft + lanyard.offsetWidth / 2 + x).toFixed(1)}px, ${(lanyard.offsetTop + y).toFixed(1)}px)`;
    };
    // Beside the badge, or below it where there is no room
    const restSpot = () => wide.matches
      ? [-lanyard.offsetWidth / 2 - 92, lanyard.offsetHeight - 120]
      : [lanyard.offsetWidth * 0.2, lanyard.offsetHeight + 14];
    const grip = [lanyard.offsetWidth * 0.12, lanyard.offsetHeight - badge.offsetHeight * 0.42];
    const onBadge = () => {
      const a = angle * Math.PI / 180;
      return [grip[0] * Math.cos(a) - grip[1] * Math.sin(a), grip[0] * Math.sin(a) + grip[1] * Math.cos(a)];
    };
    // Resolves false when something newer took over
    const tween = (id, ms, paint) => new Promise(done => {
      const start = performance.now();
      const tick = now => {
        if (id !== run) return done(false);
        const t = Math.min(Math.max(now - start, 0) / ms, 1);
        paint(t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
        if (t < 1) requestAnimationFrame(tick); else done(true);
      };
      requestAnimationFrame(tick);
    });
    const glide = (id, ms, goal) => {
      const from = at;
      return tween(id, ms, t => {
        const to = goal();
        place(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t);
      });
    };
    const swingTo = (id, ms, goal) => {
      const from = drag.target;
      return tween(id, ms, t => {
        drag.target = from + (goal - from) * t;
        place(...onBadge());
      });
    };
    const play = async () => {
      const id = ++run;
      if (!at) place(...restSpot());
      ghost.classList.add("is-on");
      if (!await glide(id, 1000, onBadge)) return;
      ghost.classList.add("is-holding");
      turns++;
      if (turns % 3 === 0) {
        // Every third time it turns the badge over instead
        turnBadge();
        if (!await tween(id, 350, () => {})) return;
      } else {
        const side = turns % 2 ? 1 : -1;
        const reach = wide.matches ? 13 : 7; // degrees; the badge stays on screen on phones
        drag = { target: angle, ghost: true };
        wake();
        if (!await swingTo(id, 800, reach * side)) return;
        if (!await swingTo(id, 1000, -0.7 * reach * side)) return;
        drag = null;
      }
      ghost.classList.remove("is-holding");
      if (!await glide(id, 1000, restSpot)) return;
      schedule(2600);
    };
    const schedule = ms => {
      clearTimeout(timer);
      if (visible && !busy) timer = setTimeout(play, ms);
    };
    const stepAside = () => {
      clearTimeout(timer);
      const id = ++run;
      if (drag && drag.ghost) drag = null;
      ghost.classList.remove("is-holding");
      if (at) glide(id, 450, restSpot);
    };
    const takeOver = () => { busy = true; stepAside(); };
    const giveBack = ms => { busy = false; schedule(ms); };
    badge.addEventListener("pointerenter", takeOver);
    badge.addEventListener("pointerleave", e => giveBack(e.pointerType === "mouse" ? 2500 : 5000));
    badge.addEventListener("focus", () => { if (badge.matches(":focus-visible")) takeOver(); });
    badge.addEventListener("blur", () => giveBack(2500));
    window.addEventListener("resize", () => { stepAside(); schedule(2500); });

    lanyard.style.visibility = "hidden";
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      observer.disconnect();
      lanyard.style.visibility = "";
      lanyard.animate(
        [{ translate: "0 -110%" }, { translate: "0 0" }],
        { duration: 900, easing: "cubic-bezier(0.2, 1.25, 0.4, 1)" }
      );
      angle = 15;
      draw();
      wake();
      new IntersectionObserver(seen => {
        const now = seen[seen.length - 1].isIntersecting;
        if (now === visible) return;
        visible = now;
        if (visible) schedule(3800); else stepAside();
      }, { threshold: 0.4 }).observe(badge);
      if (!badge.querySelector("img")) return;
      // Arrives photo first, then turns to the front by itself unless someone is handling it
      turnBadge(true);
      const settle = setTimeout(turnBadge, 1900, false);
      ["pointerdown", "keydown"].forEach(type =>
        badge.addEventListener(type, () => clearTimeout(settle), { once: true }));
    }, { threshold: 0.25 });
    observer.observe(lanyard);
  }

  // Hero devices drift with the pointer, the nearer phone more than the tablet
  function initHeroDrift() {
    const hero = document.querySelector(".hero-section");
    if (!hero) return;
    hero.addEventListener("pointermove", e => {
      const box = hero.getBoundingClientRect();
      hero.style.setProperty("--px", ((e.clientX - box.left) / box.width - 0.5).toFixed(3));
      hero.style.setProperty("--py", ((e.clientY - box.top) / box.height - 0.5).toFixed(3));
    });
    hero.addEventListener("pointerleave", () => {
      hero.style.removeProperty("--px");
      hero.style.removeProperty("--py");
    });
  }

  // The whole card leans towards the pointer, with a soft light underneath it
  function initCardTilt() {
    document.querySelectorAll(".project-card").forEach(card => {
      const MAX_DEG = 5;
      card.addEventListener("pointermove", e => {
        const box = card.getBoundingClientRect();
        const x = (e.clientX - box.left) / box.width;
        const y = (e.clientY - box.top) / box.height;
        card.style.setProperty("--ry", `${((x - 0.5) * 2 * MAX_DEG).toFixed(2)}deg`);
        card.style.setProperty("--rx", `${((0.5 - y) * 2 * MAX_DEG).toFixed(2)}deg`);
        card.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
        card.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      });
      card.addEventListener("pointerleave", () => {
        card.style.removeProperty("--rx");
        card.style.removeProperty("--ry");
      });
    });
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

    const card = createEl("article", "project-card bento-card");
    card.setAttribute("data-category", categories.join(" ").toLowerCase());

    if (isSet(proj.tint)) card.style.setProperty("--tint", proj.tint);

    // Everything sits in a device frame. CSS moves each frame from its "rest" place to
    // its "show" place while the card is hovered (see .device).
    const figure = createEl("figure", "project-figure");
    const addDevice = (content, { device = "tablet", show = [8, 6, 84], rest } = {}) => {
      const frame = createEl("div", `device device--${device}`);
      const [x, y, w] = show;
      const [rx, ry, rw, turn] = rest || [x, y + 30, w * 0.85, 0];
      if (!rest) frame.classList.add("device--waiting");
      Object.entries({ x, y, w, rx, ry, rw, i: figure.children.length })
        .forEach(([k, v]) => frame.style.setProperty(`--${k}`, v));
      frame.style.setProperty("--turn", `${turn}deg`);
      frame.appendChild(content);
      figure.appendChild(frame);
    };
    const single = { rest: [9, 15, 96, -6] };
    const showPlaceholder = () => {
      figure.textContent = "";
      const screen = createEl("div", "project-placeholder");
      screen.appendChild(createEl("span", "", "Preview coming soon"));
      addDevice(screen, single);
    };

    const sources = projectImageSources(proj);
    const screens = Array.isArray(proj.screens) ? proj.screens : [];
    if (screens.length) {
      screens.forEach(screen => {
        const img = document.createElement("img");
        img.loading = "lazy";
        img.decoding = "async";
        img.alt = screen.alt || "";
        img.src = screen.src;
        addDevice(img, screen);
      });
    } else if (sources.length) {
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
      addDevice(img, single);
    } else {
      showPlaceholder();
    }
    card.appendChild(figure);

    const body = createEl("div", "project-body");
    const head = createEl("div", "project-head");
    head.appendChild(createEl("h3", "project-title", proj.title));
    if (isSet(proj.status)) head.appendChild(createEl("span", "project-status", proj.status));
    body.appendChild(head);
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
        if (!prefersReducedMotion) {
          [...projectCards].filter(card => !card.hidden).forEach((card, i) => {
            card.animate(
              [{ opacity: 0, translate: "0 40px", scale: "0.96" }, { opacity: 1, translate: "0 0", scale: "1" }],
              { duration: 600, delay: i * 80, easing: "cubic-bezier(0.2, 0.9, 0.25, 1)", fill: "backwards" }
            );
          });
        }
      });
    });

    applyFilter();
  }
});
