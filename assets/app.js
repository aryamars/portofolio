(() => {
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const MotionLib = window.Motion || {};
  const { animate, inView, scroll } = MotionLib;

  // 1. Dark / Light Theme Toggle
  const themeToggle = document.getElementById("themeToggle");
  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "dark";
      const next = current === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("porto-theme", next);
    });
  }

  // 2. Sticky Header & Mobile Menu
  const header = document.getElementById("siteHeader");
  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");
  const scrollProgress = document.getElementById("scrollProgress");

  const updateHeaderState = () => {
    if (header) {
      header.classList.toggle("is-scrolled", window.scrollY > 24);
    }
  };
  updateHeaderState();
  window.addEventListener("scroll", updateHeaderState, { passive: true });

  // Scroll progress bar powered by Motion scroll() with smooth fallback
  if (scrollProgress) {
    if (typeof scroll === "function" && typeof animate === "function" && !prefersReducedMotion) {
      scroll(animate(scrollProgress, { scaleX: [0, 1] }, { ease: "linear" }));
    } else {
      const syncProgress = () => {
        const doc = document.documentElement;
        const max = Math.max(doc.scrollHeight - window.innerHeight, 1);
        const ratio = Math.min(Math.max(window.scrollY / max, 0), 1);
        scrollProgress.style.transform = `scaleX(${ratio})`;
      };
      syncProgress();
      window.addEventListener("scroll", syncProgress, { passive: true });
    }
  }

  if (menuToggle && navLinks) {
    menuToggle.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("is-open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });
    navLinks.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        navLinks.classList.remove("is-open");
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  // 3. Smooth Scrolling for same-page anchor links (header offset aware)
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (e) => {
      const targetId = anchor.getAttribute("href");
      if (!targetId || targetId === "#") return;
      const target = document.querySelector(targetId);
      if (!target) return;
      e.preventDefault();
      const offset = (header ? header.offsetHeight : 72) + 12;
      const top = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({
        top: Math.max(top, 0),
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    });
  });

  // Active nav highlight based on scroll position
  const sections = Array.from(document.querySelectorAll("main section[id]"));
  const sectionLinks = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
  if (sections.length && sectionLinks.length && "IntersectionObserver" in window) {
    const navObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.getAttribute("id");
          sectionLinks.forEach((a) => {
            a.classList.toggle("active", a.getAttribute("href") === `#${id}`);
          });
        });
      },
      { rootMargin: "-35% 0px -55% 0px" }
    );
    sections.forEach((sec) => navObserver.observe(sec));
  }

  // 4. Spotlight Card mouse tracking
  const spotlightCards = document.querySelectorAll(".spotlight-card");
  spotlightCards.forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty("--mouse-x", `${x}px`);
      card.style.setProperty("--mouse-y", `${y}px`);
    });
    card.addEventListener("pointerleave", () => {
      card.style.setProperty("--mouse-x", "50%");
      card.style.setProperty("--mouse-y", "50%");
    });
  });

  // 5. Scroll Reveal powered by Motion (inView + animate) with graceful fallback
  const revealItems = document.querySelectorAll("[data-reveal]");
  const revealElement = (el) => {
    if (el.dataset.revealed === "1") return;
    el.dataset.revealed = "1";
    const delayMs = Number(el.getAttribute("data-reveal-delay") || 0);
    if (prefersReducedMotion) {
      el.style.opacity = "1";
      el.style.transform = "none";
      return;
    }
    if (typeof animate === "function") {
      animate(
        el,
        { opacity: [0, 1], y: [26, 0] },
        {
          duration: 0.65,
          delay: delayMs / 1000,
          ease: [0.22, 1, 0.36, 1],
        }
      );
    } else {
      el.style.transition = `opacity 0.65s cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms, transform 0.65s cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms`;
      el.style.opacity = "1";
      el.style.transform = "translateY(0)";
    }
  };

  if (typeof inView === "function" && !prefersReducedMotion) {
    revealItems.forEach((el) => {
      inView(
        el,
        () => {
          revealElement(el);
        },
        { amount: 0.12 }
      );
    });
  } else if ("IntersectionObserver" in window && !prefersReducedMotion) {
    const revealObs = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            revealElement(entry.target);
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    revealItems.forEach((el) => revealObs.observe(el));
  } else {
    revealItems.forEach(revealElement);
  }

  // Fallback check so items already in viewport on load are always visible
  requestAnimationFrame(() => {
    revealItems.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.96) {
        revealElement(el);
      }
    });
  });

  // 6. Animated Skill Progress Bars on scroll
  const skillFills = document.querySelectorAll(".skill-fill[data-level]");
  const fillBar = (bar) => {
    if (bar.dataset.filled === "1") return;
    bar.dataset.filled = "1";
    const level = Math.min(Math.max(Number(bar.getAttribute("data-level") || 0), 0), 100);
    if (typeof animate === "function" && !prefersReducedMotion) {
      animate(
        bar,
        { width: ["0%", `${level}%`] },
        { duration: 0.95, ease: [0.22, 1, 0.36, 1] }
      );
    } else {
      bar.style.width = `${level}%`;
    }
  };

  if (typeof inView === "function" && !prefersReducedMotion) {
    skillFills.forEach((bar) => {
      inView(bar, () => fillBar(bar), { amount: 0.3 });
    });
  } else if ("IntersectionObserver" in window) {
    const skillObs = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            fillBar(entry.target);
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.3 }
    );
    skillFills.forEach((bar) => skillObs.observe(bar));
  } else {
    skillFills.forEach(fillBar);
  }
})();
