/**
 * Portfolio – main.js
 * Four independent features, each started from init() at the bottom:
 *   1. typing effect in the code editor
 *   2. reveal-on-scroll
 *   3. scroll progress bar + active nav link
 *   4. contact form (only when the form exists)
 */
(() => {
  "use strict";

  const root = document.documentElement;
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* 1. Typing effect ------------------------------------------------------ */
  const CODE_LINES = [
    '<span class="tok-comment">// about</span>',
    '<span class="tok-keyword">const</span> developer = {',
    '  name: <span class="tok-string">"Sahand Golbaghi"</span>,',
    '  role: <span class="tok-string">"Web Developer"</span>,',
    '  location: <span class="tok-string">"Sanandaj, Kurdistan"</span>,',
    '  stack: [<span class="tok-string">"Python"</span>, <span class="tok-string">"FastAPI"</span>, <span class="tok-string">"JS"</span>],',
    '  openToWork: <span class="tok-keyword">true</span>',
    "};",
  ];
  const TYPING_DELAY_MS = 420;

  function initTypingEffect() {
    const target = document.getElementById("code");
    if (!target) return;

    const cursor = '<span class="cursor"></span>';
    const render = (count) => {
      const text = CODE_LINES.slice(0, count).join("\n");
      target.innerHTML = text + (count ? "\n" : "") + cursor;
    };

    if (prefersReducedMotion) {
      render(CODE_LINES.length);
      return;
    }

    let shown = 0;
    const step = () => {
      render(shown);
      if (shown++ < CODE_LINES.length) setTimeout(step, TYPING_DELAY_MS);
    };
    step();
  }

  /* 2. Reveal on scroll --------------------------------------------------- */
  const REVEAL_SELECTOR = ".section-grid > h2, .skills > div, .job, .card, .contact > *";

  function initReveal() {
    root.classList.add("js");

    const items = document.querySelectorAll(REVEAL_SELECTOR);
    items.forEach((item) => {
      // Stagger siblings: 0s, 0.1s, 0.2s ... capped at 0.5s
      const index = Array.prototype.indexOf.call(item.parentNode.children, item);
      item.style.setProperty("--delay", `${Math.min(index, 5) * 0.1}s`);
      item.classList.add("reveal");
    });

    if (!("IntersectionObserver" in window)) {
      items.forEach((item) => item.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    items.forEach((item) => observer.observe(item));
  }

  /* 3. Progress bar and active link --------------------------------------- */
  function initScrollSpy() {
    const bar = document.getElementById("progress");
    const links = Array.from(document.querySelectorAll(".nav-links a"));
    const sections = links.map((link) => document.querySelector(link.getAttribute("href")));
    if (!bar) return;

    const update = () => {
      const scrollable = root.scrollHeight - window.innerHeight;
      const progress = scrollable > 0 ? Math.min(window.scrollY / scrollable, 1) : 0;
      bar.style.transform = `scaleX(${progress})`;

      let active = -1;
      sections.forEach((section, i) => {
        if (section && section.getBoundingClientRect().top < window.innerHeight * 0.4) active = i;
      });
      links.forEach((link, i) => link.classList.toggle("is-active", i === active));
    };

    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  /* 4. Contact form ------------------------------------------------------- */
  const CONTACT_ENDPOINT = "/api/contact";
  const MESSAGES = {
    sending: "در حال ارسال…",
    success: "پیامت ارسال شد. ممنون!",
    invalid: "نام، ایمیل معتبر و پیام (حداقل ۱۰ کاراکتر) را وارد کن.",
    tooMany: "تعداد درخواست‌ها زیاد است. چند دقیقه بعد دوباره تلاش کن.",
    failed: "مشکلی پیش آمد. دوباره تلاش کن.",
    offline: "ارتباط با سرور برقرار نشد.",
  };

  function statusMessage(status) {
    if (status === 422) return MESSAGES.invalid;
    if (status === 429) return MESSAGES.tooMany;
    return MESSAGES.failed;
  }

  function initContactForm() {
    const form = document.getElementById("contactForm");
    if (!form) return; // static version has no form

    const status = document.getElementById("formStatus");
    const submit = form.querySelector("button[type=submit]");

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      status.textContent = MESSAGES.sending;
      submit.disabled = true;

      const data = new FormData(form);
      const payload = {
        name: data.get("name"),
        email: data.get("email"),
        message: data.get("message"),
        hp_trap: data.get("hp_trap") || "",
      };

      try {
        const response = await fetch(CONTACT_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (response.ok) form.reset();
        status.textContent = response.ok ? MESSAGES.success : statusMessage(response.status);
      } catch {
        status.textContent = MESSAGES.offline;
      } finally {
        submit.disabled = false;
      }
    });
  }

  /* Start ----------------------------------------------------------------- */
  initTypingEffect();
  initReveal();
  initScrollSpy();
  initContactForm();
})();
