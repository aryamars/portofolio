import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = __dirname;
const DATA_PATH = path.join(ROOT_DIR, "data", "portfolio.json");
const ASSETS_DIR = path.join(ROOT_DIR, "assets");
const DIST_DIR = path.join(ROOT_DIR, "dist");

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttr(value) {
  return escapeHtml(value);
}

function safeUrl(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (
    raw.startsWith("https://") ||
    raw.startsWith("http://") ||
    raw.startsWith("mailto:") ||
    raw.startsWith("tel:") ||
    raw.startsWith("/") ||
    raw.startsWith("#")
  ) {
    return raw;
  }
  return "";
}

function resolveWhatsappUrl(contact) {
  const direct = safeUrl(contact?.whatsapp);
  if (direct) return direct;
  const digits = String(contact?.phone ?? "").replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}` : "";
}

function formatDisplayHost(url) {
  try {
    const parsed = new URL(url);
    return parsed.hostname + (parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "");
  } catch {
    return url;
  }
}

function isValidSlug(slug) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(slug);
}

function assetExists(webPath) {
  if (!webPath || typeof webPath !== "string") return false;
  const rel = webPath.replace(/^\/+/, "").replace(/^assets\//, "");
  if (!rel || rel.includes("..") || path.isAbsolute(rel)) return false;
  const full = path.join(ASSETS_DIR, rel);
  try {
    return fs.statSync(full).isFile();
  } catch {
    return false;
  }
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === ".gitkeep") continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function themeInitScript() {
  return `<script>
      (function () {
        const saved = localStorage.getItem("porto-theme");
        if (saved === "light" || saved === "dark") {
          document.documentElement.setAttribute("data-theme", saved);
        }
        document.documentElement.classList.add("js-motion");
      })();
    </script>`;
}

function themeToggleIcons() {
  return `<svg
              class="icon-moon"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
            <svg
              class="icon-sun"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <circle cx="12" cy="12" r="5" />
              <line x1="12" y1="1" x2="12" y2="3" />
              <line x1="12" y1="21" x2="12" y2="23" />
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
              <line x1="1" y1="12" x2="3" y2="12" />
              <line x1="21" y1="12" x2="23" y2="12" />
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>`;
}

function menuIcon() {
  return `<svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            >
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>`;
}

function experienceMetaLabel(exp) {
  if (exp.period && exp.duration) return `${exp.period} · ${exp.duration}`;
  if (exp.period) return exp.period;
  if (exp.duration) return `Durasi ${exp.duration}`;
  return "Pengalaman Kerja";
}

function inferPlatform(p) {
  if (p.platform === "web" || p.platform === "mobile" || p.platform === "design") {
    return p.platform;
  }
  if (!p.featured) return "design";
  const text = `${p.category ?? ""} ${(p.tags ?? []).join(" ")}`.toLowerCase();
  if (/mobile|android|ios|iot/.test(text)) return "mobile";
  return "web";
}

function toProjectView(p) {
  return {
    slug: p.slug,
    title: p.title,
    year: p.year ?? null,
    yearLabel: p.year != null ? String(p.year) : "",
    category: p.category,
    platform: inferPlatform(p),
    featured: Boolean(p.featured),
    shortDescription: p.short_description,
    description: p.description,
    tags: Array.isArray(p.tags) ? p.tags : [],
    repoUrl: p.repo_url ?? null,
    demoUrl: p.demo_url ?? null,
    image: p.image,
    imageExists: assetExists(p.image),
  };
}

function renderIndex(data) {
  const { meta, profile, summary, contact, content_creation: cc } = data;
  const avatarExists = assetExists(profile.avatar);
  const aboutPhotoExists = assetExists(profile.about_photo);
  const skillsPhotoExists = assetExists(profile.skills_photo);
  const closingExists = assetExists(profile.closing_illustration);

  const education = (data.education ?? []).map((e) => ({
    ...e,
    imageExists: assetExists(e.image),
  }));
  const skills = data.skills ?? [];
  const experience = (data.experience ?? []).map((e) => ({
    ...e,
    metaLabel: experienceMetaLabel(e),
    imageExists: assetExists(e.image),
  }));
  const organizations = (data.organizations ?? []).map((o) => ({
    ...o,
    imageExists: assetExists(o.image),
  }));
  const committees = (data.committees ?? []).map((c) => ({
    ...c,
    imageExists: assetExists(c.image),
  }));
  const projects = (data.projects ?? []).map(toProjectView);
  const webProjects = projects.filter((p) => p.featured && p.platform !== "mobile");
  const mobileProjects = projects.filter((p) => p.featured && p.platform === "mobile");
  const designProjects = projects.filter((p) => !p.featured);
  const smallBusinesses = (data.small_businesses ?? []).map((b) => ({
    ...b,
    imageExists: assetExists(b.image),
  }));

  const cvUrl = safeUrl(summary.cv_url);
  const githubUrl = safeUrl(contact.github);
  const emailRaw = contact.email ? String(contact.email).trim() : "";
  const whatsappUrl = resolveWhatsappUrl(contact);
  const instagramUrl = safeUrl(contact.instagram);
  const tiktokUrl = safeUrl(contact.tiktok);

  const educationHtml = education
    .map(
      (edu, i) => `            <article
              class="spotlight-card edu-card"
              data-reveal
              data-reveal-delay="${i * 90}"
            >
              <div class="edu-head">
                <div class="edu-avatar">
                  ${
                    edu.imageExists
                      ? `<img
                    src="${escapeAttr(edu.image)}"
                    alt="${escapeAttr(edu.institution)}"
                    loading="lazy"
                  />`
                      : `<div class="media-placeholder is-circle">
                    <div class="placeholder-monogram">
                      ${i === 0 ? "UN" : "SM"}
                    </div>
                  </div>`
                  }
                </div>
                <div>
                  <h3>${escapeHtml(edu.institution)}</h3>
                  <span class="edu-period">${escapeHtml(edu.period)}</span>
                </div>
              </div>
              <div class="edu-meta">
                ${edu.faculty ? `${escapeHtml(edu.faculty)} · ` : ""}${escapeHtml(edu.major)}
              </div>
              <p>${escapeHtml(edu.description)}</p>
            </article>`
    )
    .join("\n");

  const skillsHtml = skills
    .map(
      (skill) => `                <div class="skill-item">
                  <div class="skill-top">
                    <span class="skill-name">${escapeHtml(skill.name)}</span>
                    <span class="skill-pct">${escapeHtml(skill.level)}%</span>
                  </div>
                  <div
                    class="skill-track"
                    role="progressbar"
                    aria-valuenow="${escapeAttr(skill.level)}"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    aria-label="${escapeAttr(skill.name)}"
                  >
                    <div
                      class="skill-fill"
                      data-level="${escapeAttr(skill.level)}"
                    ></div>
                  </div>
                </div>`
    )
    .join("\n");

  const experienceHtml = experience
    .map(
      (exp, i) => `            <article
              class="spotlight-card exp-card"
              data-reveal
              data-reveal-delay="${i * 70}"
            >
              <div class="exp-head">
                <div>
                  <span class="exp-company">${escapeHtml(exp.company)}</span>
                  <h3>${escapeHtml(exp.role)}</h3>
                </div>
                ${exp.needs_review ? `<span class="badge badge-warn">Perlu cek</span>` : ""}
              </div>
              <div class="exp-media">
                ${
                  exp.imageExists
                    ? `<img
                  src="${escapeAttr(exp.image)}"
                  alt="${escapeAttr(exp.company)}"
                  loading="lazy"
                />`
                    : `<div class="media-placeholder">
                  <div class="placeholder-label">${escapeHtml(exp.company)}</div>
                  <div class="placeholder-hint">${escapeHtml(exp.role)}</div>
                </div>`
                }
              </div>
              <span class="exp-meta">${escapeHtml(exp.metaLabel)}</span>
              <p>${escapeHtml(exp.description)}</p>
            </article>`
    )
    .join("\n");

  const organizationsHtml = organizations
    .map(
      (org, i) => `            <article
              class="spotlight-card org-card"
              data-reveal
              data-reveal-delay="${i * 80}"
            >
              <div class="org-media">
                ${
                  org.imageExists
                    ? `<img
                  src="${escapeAttr(org.image)}"
                  alt="${escapeAttr(org.name)}"
                  loading="lazy"
                />`
                    : `<div class="media-placeholder">
                  <div class="placeholder-label">${escapeHtml(org.name)}</div>
                  <div class="placeholder-hint">${escapeHtml(org.period)}</div>
                </div>`
                }
              </div>
              <div class="org-body">
                <span class="org-role">${escapeHtml(org.role)}</span>
                <h3>${escapeHtml(org.name)}</h3>
                <span class="org-period">${escapeHtml(org.period)}</span>
                <p>${escapeHtml(org.description)}</p>
              </div>
            </article>`
    )
    .join("\n");

  const committeesHtml = committees
    .map(
      (com, i) => `            <article
              class="spotlight-card org-card"
              data-reveal
              data-reveal-delay="${i * 80}"
            >
              <div class="org-media">
                ${
                  com.imageExists
                    ? `<img
                  src="${escapeAttr(com.image)}"
                  alt="${escapeAttr(com.name)}"
                  loading="lazy"
                />`
                    : `<div class="media-placeholder">
                  <div class="placeholder-label">${escapeHtml(com.name)}</div>
                  <div class="placeholder-hint">${escapeHtml(com.period)}</div>
                </div>`
                }
              </div>
              <div class="org-body">
                <span class="org-role">${escapeHtml(com.role)}</span>
                <h3>${escapeHtml(com.name)}</h3>
                <span class="org-period">${escapeHtml(com.period)}</span>
                <p>${escapeHtml(com.description)}</p>
              </div>
            </article>`
    )
    .join("\n");

  const renderFeaturedCard = (project, i) => `            <a
              href="/projects/${escapeAttr(project.slug)}"
              class="spotlight-card project-card"
              data-reveal
              data-reveal-delay="${i * 80}"
            >
              <div class="project-thumb">
                ${
                  project.imageExists
                    ? `<img
                  src="${escapeAttr(project.image)}"
                  alt="${escapeAttr(project.title)}"
                  loading="lazy"
                />`
                    : `<div class="media-placeholder">
                  <div class="placeholder-monogram">${project.year != null ? escapeHtml(project.year) : "PR"}</div>
                  <div class="placeholder-label">${escapeHtml(project.title)}</div>
                  <div class="placeholder-hint">${escapeHtml(project.category)}</div>
                </div>`
                }
              </div>
              <div class="project-body">
                <div class="project-meta">
                  <span class="badge badge-accent">${escapeHtml(project.category)}</span>
                  ${project.yearLabel ? `<span class="project-year">${escapeHtml(project.yearLabel)}</span>` : ""}
                </div>
                <h3>${escapeHtml(project.title)}</h3>
                <p>${escapeHtml(project.shortDescription)}</p>
                <div class="tags">
                  ${project.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("\n                  ")}
                </div>
                <span class="card-link">Lihat Detail →</span>
              </div>
            </a>`;

  const webProjectsHtml = webProjects.map(renderFeaturedCard).join("\n");
  const mobileProjectsHtml = mobileProjects.map(renderFeaturedCard).join("\n");

  const designProjectsHtml = designProjects
    .map(
      (project, i) => `            <a
              href="/projects/${escapeAttr(project.slug)}"
              class="spotlight-card project-card"
              data-reveal
              data-reveal-delay="${i * 60}"
            >
              <div class="project-thumb">
                ${
                  project.imageExists
                    ? `<img
                  src="${escapeAttr(project.image)}"
                  alt="${escapeAttr(project.title)}"
                  loading="lazy"
                />`
                    : `<div class="media-placeholder">
                  <div class="placeholder-label">${escapeHtml(project.title)}</div>
                  <div class="placeholder-hint">Desain Grafis${project.yearLabel ? ` · ${escapeHtml(project.yearLabel)}` : ""}</div>
                </div>`
                }
              </div>
              <div class="project-body">
                <div class="project-meta">
                  <span class="badge">${escapeHtml(project.category)}</span>
                  ${project.yearLabel ? `<span class="project-year">${escapeHtml(project.yearLabel)}</span>` : ""}
                </div>
                <h3>${escapeHtml(project.title)}</h3>
                <span class="card-link">Lihat Detail →</span>
              </div>
            </a>`
    )
    .join("\n");

  const socialHtml = (cc.platforms ?? [])
    .map((item, i) => {
      const url = safeUrl(item.url);
      return `            <article
              class="spotlight-card social-card"
              data-reveal
              data-reveal-delay="${i * 70}"
            >
              <span class="social-platform">${escapeHtml(item.platform)}</span>
              <h3>${escapeHtml(item.handle)}</h3>
              <p>${escapeHtml(item.notes_from_screenshot)}</p>
              ${
                url
                  ? `<a
                class="card-link"
                href="${escapeAttr(url)}"
                target="_blank"
                rel="noopener noreferrer"
                >Buka Profil ↗</a
              >`
                  : ""
              }
            </article>`;
    })
    .join("\n");

  const businessesHtml = smallBusinesses
    .map(
      (biz, i) => `            <article
              class="spotlight-card business-card"
              data-reveal
              data-reveal-delay="${i * 90}"
            >
              <div class="exp-media">
                ${
                  biz.imageExists
                    ? `<img
                  src="${escapeAttr(biz.image)}"
                  alt="${escapeAttr(biz.name)}"
                  loading="lazy"
                />`
                    : `<div class="media-placeholder">
                  <div class="placeholder-label">${escapeHtml(biz.name)}</div>
                  <div class="placeholder-hint">${escapeHtml(biz.handle)}</div>
                </div>`
                }
              </div>
              <div>
                <span class="exp-company">${escapeHtml(biz.handle)}</span>
                <h3>${escapeHtml(biz.name)}</h3>
              </div>
              ${biz.slogan ? `<span class="business-slogan">${escapeHtml(biz.slogan)}</span>` : ""}
              <p>${escapeHtml(biz.description)}</p>
              <div class="business-links">
                ${(biz.links ?? [])
                  .map((link) => {
                    const url = safeUrl(link.url);
                    if (url) {
                      return `<a
                  class="btn btn-ghost btn-sm"
                  href="${escapeAttr(url)}"
                  target="_blank"
                  rel="noopener noreferrer"
                  >${escapeHtml(link.platform)}: ${escapeHtml(link.handle)} ↗</a
                >`;
                    }
                    return `<span class="badge"
                  >${escapeHtml(link.platform)}: ${escapeHtml(link.handle)}</span
                >`;
                  })
                  .join("\n                ")}
              </div>
            </article>`
    )
    .join("\n");

  return `<!doctype html>
<html lang="id" data-theme="dark">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(profile.full_name)} — ${escapeHtml(profile.brand)}</title>
    <meta name="description" content="${escapeAttr(profile.role_tagline)}" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@600;700;800&display=swap"
      rel="stylesheet"
    />
    <link rel="stylesheet" href="/assets/styles.css" />
    ${themeInitScript()}
  </head>
  <body>
    <div class="scroll-progress" id="scrollProgress" aria-hidden="true"></div>

    <header class="site-header" id="siteHeader">
      <div class="container nav-inner">
        <a class="brand" href="#home"
          >PORTFOLIO<span class="brand-dot">.</span></a
        >

        <nav class="nav-links" id="navLinks" aria-label="Navigasi utama">
          <a href="#about">Tentang</a>
          <a href="#education">Pendidikan</a>
          <a href="#skills">Keahlian</a>
          <a href="#experience">Pengalaman</a>
          <a href="#projects">Proyek</a>
          <a href="#contact">Kontak</a>
        </nav>

        <div class="nav-actions">
          <button
            class="theme-toggle"
            id="themeToggle"
            type="button"
            aria-label="Ganti tema gelap atau terang"
          >
            ${themeToggleIcons()}
          </button>
          ${
            whatsappUrl
              ? `<a
            class="btn btn-primary btn-sm nav-cta-desktop"
            href="${escapeAttr(whatsappUrl)}"
            target="_blank"
            rel="noopener noreferrer"
            >Contact Me</a
          >`
              : `<a class="btn btn-primary btn-sm nav-cta-desktop" href="#contact"
            >Contact Me</a
          >`
          }
          <button
            class="menu-toggle"
            id="menuToggle"
            type="button"
            aria-label="Buka menu navigasi"
            aria-expanded="false"
          >
            ${menuIcon()}
          </button>
        </div>
      </div>
    </header>

    <main>
      <!-- Hero -->
      <section class="hero" id="home">
        <div class="hero-bg-split" aria-hidden="true"></div>
        <div class="hero-dots" aria-hidden="true"></div>
        <div class="container hero-grid">
          <div data-reveal data-reveal-delay="0">
            <span class="eyebrow">${escapeHtml(profile.greeting)}</span>
            <h1 class="hero-title">I’M ${escapeHtml(profile.display_name)}</h1>
            <p class="hero-subtitle">
              ${escapeHtml(profile.role_tagline)} — ${escapeHtml(profile.education_current.institution)}.
            </p>

            <div class="hero-actions">
              <a class="btn btn-split" href="#projects">
                <span class="btn-split-text">PORTOFOLIO</span>
                <span class="btn-split-icon" aria-hidden="true">→</span>
              </a>
              <a class="btn btn-ghost" href="#about">Tentang Saya</a>
            </div>

            <div class="hero-stats">
              <div class="stat-item">
                <strong>${projects.length}+</strong>
                <span>Proyek &amp; Desain</span>
              </div>
              <div class="stat-item">
                <strong>${experience.length}</strong>
                <span>Pengalaman Kerja</span>
              </div>
              <div class="stat-item">
                <strong>${escapeHtml(meta.portfolio_year)}</strong>
                <span>Edisi Portofolio</span>
              </div>
            </div>
          </div>

          <div class="hero-media" data-reveal data-reveal-delay="120">
            <div class="hero-portrait-frame spotlight-card">
              ${
                avatarExists
                  ? `<img
                src="${escapeAttr(profile.avatar)}"
                alt="Foto ${escapeAttr(profile.full_name)}"
                loading="eager"
              />`
                  : `<div class="media-placeholder">
                <div class="placeholder-monogram">AR</div>
                <div class="placeholder-label">${escapeHtml(profile.full_name)}</div>
                <div class="placeholder-hint">
                  Tambahkan profile-hero.png di folder assets/
                </div>
              </div>`
              }
            </div>
          </div>
        </div>
      </section>

      <!-- About -->
      <section class="section" id="about">
        <div class="container">
          <div class="section-header" data-reveal>
            <h2>Tentang Saya</h2>
            <div class="section-rule" aria-hidden="true"></div>
          </div>

          <div class="about-grid">
            <div class="offset-frame" data-reveal data-reveal-delay="60">
              <div class="offset-frame-inner">
                ${
                  aboutPhotoExists
                    ? `<img
                  src="${escapeAttr(profile.about_photo)}"
                  alt="Foto aktivitas ${escapeAttr(profile.full_name)}"
                  loading="lazy"
                />`
                    : `<div class="media-placeholder">
                  <div class="placeholder-monogram">AR</div>
                  <div class="placeholder-label">Foto Tentang Saya</div>
                  <div class="placeholder-hint">
                    Tambahkan about-photo.png di assets/
                  </div>
                </div>`
                }
              </div>
            </div>

            <div class="about-content" data-reveal data-reveal-delay="140">
              <div class="info-pills">
                <span class="pill"
                  >Semester ${escapeHtml(profile.education_current.semester)}</span
                >
                <span class="pill"
                  >${escapeHtml(profile.education_current.program)}</span
                >
                <span class="pill">${escapeHtml(contact.location)}</span>
              </div>
              <p>${escapeHtml(summary.about)}</p>
              <div class="hero-actions">
                ${
                  cvUrl
                    ? `<a
                  class="btn btn-outline"
                  href="${escapeAttr(cvUrl)}"
                  target="_blank"
                  rel="noopener noreferrer"
                  >Download CV</a
                >`
                    : `<span
                  class="btn btn-outline btn-disabled"
                  title="URL CV belum ditambahkan di data/portfolio.json"
                  >Download CV (belum ditautkan)</span
                >`
                }
                ${
                  githubUrl
                    ? `<a
                  class="btn btn-ghost"
                  href="${escapeAttr(githubUrl)}"
                  target="_blank"
                  rel="noopener noreferrer"
                  >GitHub ↗</a
                >`
                    : ""
                }
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Education -->
      <section class="section section-alt" id="education">
        <div class="container">
          <div class="section-header" data-reveal>
            <h2>Riwayat Pendidikan</h2>
            <div class="section-rule" aria-hidden="true"></div>
          </div>

          <div class="edu-grid">
${educationHtml}
          </div>
        </div>
      </section>

      <!-- Skills -->
      <section class="section" id="skills">
        <div class="container">
          <div class="section-header" data-reveal>
            <h2>Personal Skills</h2>
            <div class="section-rule" aria-hidden="true"></div>
          </div>

          <div class="skills-grid">
            <div data-reveal data-reveal-delay="60">
              <div class="skill-bars">
${skillsHtml}
              </div>
              <p>${escapeHtml(summary.skills_overview)}</p>
            </div>

            <div
              class="offset-frame offset-frame-right"
              data-reveal
              data-reveal-delay="140"
            >
              <div class="offset-frame-inner">
                ${
                  skillsPhotoExists
                    ? `<img
                  src="${escapeAttr(profile.skills_photo)}"
                  alt="Ilustrasi keahlian ${escapeAttr(profile.full_name)}"
                  loading="lazy"
                />`
                    : `<div class="media-placeholder">
                  <div class="placeholder-monogram">SK</div>
                  <div class="placeholder-label">Personal Skills</div>
                  <div class="placeholder-hint">
                    Tambahkan skills-photo.png di assets/
                  </div>
                </div>`
                }
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Experience -->
      <section class="section section-alt" id="experience">
        <div class="container">
          <div class="section-header" data-reveal>
            <h2>Pengalaman Kerja</h2>
            <div class="section-rule" aria-hidden="true"></div>
          </div>

          <div class="cards-grid">
${experienceHtml}
          </div>

          <h3 class="sub-heading" data-reveal>Pengalaman Organisasi</h3>
          <div class="org-grid">
${organizationsHtml}
          </div>

          <h3 class="sub-heading" data-reveal>Pengalaman Kepanitiaan</h3>
          <div class="committee-grid">
${committeesHtml}
          </div>
        </div>
      </section>

      <!-- Featured Projects -->
      <section class="section" id="projects">
        <div class="container">
          <div class="section-header" data-reveal>
            <h2>Proyek Unggulan</h2>
            <div class="section-rule" aria-hidden="true"></div>
          </div>
          <p class="section-lead" data-reveal>
            Karya pilihan UI/UX Design, Web &amp; Mobile Development, IoT, dan
            perangkat lunak sistem informasi. Klik kartu untuk melihat detail
            lengkap proyek.
          </p>

          <h3 class="sub-heading" style="margin-top: 0;" data-reveal>Desktop &amp; Web</h3>
          <div class="projects-grid projects-grid-web">
${webProjectsHtml}
          </div>

          <h3 class="sub-heading" data-reveal>Android &amp; Mobile</h3>
          <div class="projects-grid projects-grid-mobile">
${mobileProjectsHtml}
          </div>

          <h3 class="sub-heading" data-reveal>Design Project</h3>
          <div class="design-grid">
${designProjectsHtml}
          </div>
        </div>
      </section>

      <!-- Content Creation & Small Business -->
      <section class="section section-alt" id="ventures">
        <div class="container">
          <div class="section-header" data-reveal>
            <h2>${escapeHtml(cc.title)} &amp; Bisnis</h2>
            <div class="section-rule" aria-hidden="true"></div>
          </div>
          <p class="section-lead" data-reveal>
            ${escapeHtml(cc.description)}
          </p>

          <div class="social-grid">
${socialHtml}
          </div>

          <h3 class="sub-heading" data-reveal>Small Business</h3>
          <div class="business-grid">
${businessesHtml}
          </div>
        </div>
      </section>

      <!-- Closing / Contact -->
      <section class="closing-banner" id="contact">
        <div class="container closing-grid">
          <div class="closing-visual" data-reveal>
            ${
              closingExists
                ? `<img
              src="${escapeAttr(profile.closing_illustration)}"
              alt="Ilustrasi ${escapeAttr(profile.full_name)}"
              loading="lazy"
            />`
                : `<div class="media-placeholder">
              <div class="placeholder-monogram">AR</div>
              <div class="placeholder-label">
                ${escapeHtml(meta.portfolio_year)} Portofolio
              </div>
              <div class="placeholder-hint">
                Tambahkan closing-illustration.png di assets/
              </div>
            </div>`
            }
          </div>

          <div class="closing-content" data-reveal data-reveal-delay="100">
            <span class="eyebrow">${escapeHtml(meta.portfolio_year)} Portofolio</span>
            <h2>${escapeHtml(summary.closing_title)}</h2>
            <p>${escapeHtml(summary.closing_message)}</p>

            <div class="hero-actions">
              ${
                whatsappUrl
                  ? `<a
                class="btn btn-primary"
                href="${escapeAttr(whatsappUrl)}"
                target="_blank"
                rel="noopener noreferrer"
                >Contact Me (WhatsApp) ↗</a
              >`
                  : ""
              }
              ${
                emailRaw
                  ? `<a class="btn btn-outline" href="mailto:${escapeAttr(emailRaw)}"
                >Email Saya</a
              >`
                  : ""
              }
              ${
                instagramUrl
                  ? `<a
                class="btn ${whatsappUrl ? "btn-outline" : "btn-primary"}"
                href="${escapeAttr(instagramUrl)}"
                target="_blank"
                rel="noopener noreferrer"
                >Instagram @wangir_ar ↗</a
              >`
                  : ""
              }
              ${
                githubUrl
                  ? `<a
                class="btn btn-outline"
                href="${escapeAttr(githubUrl)}"
                target="_blank"
                rel="noopener noreferrer"
                >GitHub ↗</a
              >`
                  : ""
              }
              ${
                tiktokUrl
                  ? `<a
                class="btn btn-ghost"
                href="${escapeAttr(tiktokUrl)}"
                target="_blank"
                rel="noopener noreferrer"
                >TikTok ↗</a
              >`
                  : ""
              }
            </div>
          </div>
        </div>
      </section>
    </main>

    <footer class="site-footer">
      <div class="container footer-inner">
        <span
          >© ${escapeHtml(meta.portfolio_year)} ${escapeHtml(profile.full_name)}. Dibangun dengan HTML, CSS, JS + Motion.</span
        >
        <div class="footer-links">
          <a href="#home">Atas</a>
          <a href="#projects">Proyek</a>
          <a href="#contact">Kontak</a>
        </div>
      </div>
    </footer>

    <script src="/assets/vendor/motion.js"></script>
    <script src="/assets/app.js"></script>
  </body>
</html>
`;
}

function renderProject(data, project, prevProject, nextProject, related) {
  const { meta, profile, contact } = data;
  const repoUrl = safeUrl(project.repoUrl);
  const demoUrl = safeUrl(project.demoUrl);
  const whatsappUrl = resolveWhatsappUrl(contact);
  const instagramUrl = safeUrl(contact.instagram);

  const relatedHtml = related.length
    ? `    <section class="section section-alt">
      <div class="container">
        <div class="section-header" data-reveal>
          <h2>Proyek Lainnya</h2>
          <div class="section-rule" aria-hidden="true"></div>
        </div>

        <div class="design-grid">
          ${related
            .map(
              (item, i) => `<a href="/projects/${escapeAttr(item.slug)}" class="spotlight-card project-card" data-reveal data-reveal-delay="${i * 70}">
            <div class="project-thumb">
              ${
                item.imageExists
                  ? `<img src="${escapeAttr(item.image)}" alt="${escapeAttr(item.title)}" loading="lazy">`
                  : `<div class="media-placeholder">
                  <div class="placeholder-label">${escapeHtml(item.title)}</div>
                  <div class="placeholder-hint">${escapeHtml(item.category)}${item.yearLabel ? ` · ${escapeHtml(item.yearLabel)}` : ""}</div>
                </div>`
              }
            </div>
            <div class="project-body">
              <div class="project-meta">
                <span class="badge">${escapeHtml(item.category)}</span>
                ${item.yearLabel ? `<span class="project-year">${escapeHtml(item.yearLabel)}</span>` : ""}
              </div>
              <h3>${escapeHtml(item.title)}</h3>
              <span class="card-link">Lihat Detail →</span>
            </div>
          </a>`
            )
            .join("\n          ")}
        </div>
      </div>
    </section>`
    : "";

  return `<!doctype html>
<html lang="id" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(project.title)} — ${escapeHtml(profile.full_name)}</title>
  <meta name="description" content="${escapeAttr(project.shortDescription)}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/styles.css">
  ${themeInitScript()}
</head>
<body>
  <div class="scroll-progress" id="scrollProgress" aria-hidden="true"></div>

  <header class="site-header" id="siteHeader">
    <div class="container nav-inner">
      <a class="brand" href="/">PORTFOLIO<span class="brand-dot">.</span></a>

      <nav class="nav-links" id="navLinks" aria-label="Navigasi utama">
        <a href="/#about">Tentang</a>
        <a href="/#skills">Keahlian</a>
        <a href="/#experience">Pengalaman</a>
        <a href="/#projects" class="active">Proyek</a>
        <a href="/#contact">Kontak</a>
      </nav>

      <div class="nav-actions">
        <button class="theme-toggle" id="themeToggle" type="button" aria-label="Ganti tema gelap atau terang">
          ${themeToggleIcons()}
        </button>
        <a class="btn btn-primary btn-sm nav-cta-desktop" href="/#projects">Semua Proyek</a>
        <button class="menu-toggle" id="menuToggle" type="button" aria-label="Buka menu navigasi" aria-expanded="false">
          ${menuIcon()}
        </button>
      </div>
    </div>
  </header>

  <main>
    <section class="detail-hero">
      <div class="container">
        <a class="back-link" href="/#projects">← Kembali ke Daftar Proyek</a>

        <div class="detail-grid">
          <div class="detail-media spotlight-card" data-reveal>
            ${
              project.imageExists
                ? `<img src="${escapeAttr(project.image)}" alt="${escapeAttr(project.title)}">`
                : `<div class="media-placeholder">
                <div class="placeholder-monogram">${project.year != null ? escapeHtml(project.year) : "PR"}</div>
                <div class="placeholder-label">${escapeHtml(project.title)}</div>
                <div class="placeholder-hint">Tambahkan ${escapeHtml(project.image)} ke folder assets/</div>
              </div>`
            }
          </div>

          <div class="detail-info" data-reveal data-reveal-delay="100">
            <span class="badge badge-accent">${escapeHtml(project.category)}</span>
            <h1>${escapeHtml(project.title)}</h1>
            <p class="detail-desc">${escapeHtml(project.description)}</p>

            <div class="detail-meta-list">
              ${
                project.year != null
                  ? `<div class="detail-meta-row">
                <span>Tahun</span>
                <strong>${escapeHtml(project.year)}</strong>
              </div>`
                  : ""
              }
              <div class="detail-meta-row">
                <span>Kategori</span>
                <strong>${escapeHtml(project.category)}</strong>
              </div>
              ${
                demoUrl
                  ? `<div class="detail-meta-row">
                <span>Website</span>
                <strong><a href="${escapeAttr(demoUrl)}" target="_blank" rel="noopener noreferrer" style="color: var(--accent);">${escapeHtml(formatDisplayHost(demoUrl))} ↗</a></strong>
              </div>`
                  : ""
              }
            </div>

            <div class="tags" style="margin-bottom: 1.5rem;">
              ${project.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("\n              ")}
            </div>

            <div class="hero-actions" style="margin-top: 0;">
              ${repoUrl ? `<a class="btn btn-primary" href="${escapeAttr(repoUrl)}" target="_blank" rel="noopener noreferrer">Lihat Repository ↗</a>` : ""}
              ${demoUrl ? `<a class="btn ${repoUrl ? "btn-outline" : "btn-primary"}" href="${escapeAttr(demoUrl)}" target="_blank" rel="noopener noreferrer">Live Demo ↗</a>` : ""}
              ${instagramUrl ? `<a class="btn btn-ghost" href="${escapeAttr(instagramUrl)}" target="_blank" rel="noopener noreferrer">Instagram ↗</a>` : ""}
              ${
                whatsappUrl
                  ? `<a class="btn btn-ghost" href="${escapeAttr(whatsappUrl)}" target="_blank" rel="noopener noreferrer">Hubungi Saya ↗</a>`
                  : `<a class="btn btn-ghost" href="/#contact">Hubungi Saya</a>`
              }
            </div>
          </div>
        </div>

        <div class="project-nav-bar" data-reveal data-reveal-delay="120">
          ${
            prevProject
              ? `<a class="spotlight-card project-nav-card" href="/projects/${escapeAttr(prevProject.slug)}">
              <span class="exp-meta">← Proyek Sebelumnya</span>
              <strong>${escapeHtml(prevProject.title)}</strong>
            </a>`
              : `<div></div>`
          }
          ${
            nextProject
              ? `<a class="spotlight-card project-nav-card align-right" href="/projects/${escapeAttr(nextProject.slug)}">
              <span class="exp-meta">Proyek Berikutnya →</span>
              <strong>${escapeHtml(nextProject.title)}</strong>
            </a>`
              : `<div></div>`
          }
        </div>
      </div>
    </section>

${relatedHtml}
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <span>© ${escapeHtml(meta.portfolio_year)} ${escapeHtml(profile.full_name)}. Dibangun dengan HTML, CSS, JS + Motion.</span>
      <div class="footer-links">
        <a href="/">Beranda</a>
        <a href="/#projects">Semua Proyek</a>
        <a href="/#contact">Kontak</a>
      </div>
    </div>
  </footer>

  <script src="/assets/vendor/motion.js"></script>
  <script src="/assets/app.js"></script>
</body>
</html>
`;
}

function renderNotFound(profile) {
  return `<!doctype html>
<html lang="id" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Halaman tidak ditemukan — ${escapeHtml(profile.full_name)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/styles.css">
  ${themeInitScript()}
</head>
<body class="not-found-body">
  <div class="not-found-card">
    <span class="eyebrow">404</span>
    <h1>Halaman tidak ditemukan</h1>
    <p>Halaman atau proyek yang Anda cari tidak tersedia di portofolio ini.</p>
    <a class="btn btn-primary" href="/#projects">Kembali ke Portofolio</a>
  </div>
</body>
</html>
`;
}

function main() {
  if (!fs.existsSync(DATA_PATH)) {
    throw new Error(`File data tidak ditemukan: ${DATA_PATH}`);
  }
  const raw = fs.readFileSync(DATA_PATH, "utf8");
  const data = JSON.parse(raw);

  const rawProjects = Array.isArray(data.projects) ? data.projects : [];
  const seenSlugs = new Set();
  for (const p of rawProjects) {
    if (!p.slug || !isValidSlug(p.slug)) {
      throw new Error(`Slug proyek tidak valid: ${JSON.stringify(p.slug)}`);
    }
    if (seenSlugs.has(p.slug)) {
      throw new Error(`Slug proyek duplikat: ${p.slug}`);
    }
    seenSlugs.add(p.slug);
  }

  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  // Copy all static assets (CSS, JS, vendor, images)
  if (fs.existsSync(ASSETS_DIR)) {
    copyDir(ASSETS_DIR, path.join(DIST_DIR, "assets"));
  }

  // Generate main landing page
  fs.writeFileSync(path.join(DIST_DIR, "index.html"), renderIndex(data), "utf8");

  // Generate static project detail pages at /projects/<slug>/index.html
  const projectViews = rawProjects.map(toProjectView);
  for (let i = 0; i < projectViews.length; i += 1) {
    const current = projectViews[i];
    const prevProject = i > 0 ? projectViews[i - 1] : null;
    const nextProject = i + 1 < projectViews.length ? projectViews[i + 1] : null;
    const related = projectViews
      .filter((item, idx) => idx !== i && item.featured === current.featured)
      .slice(0, 3);

    const outDir = path.join(DIST_DIR, "projects", current.slug);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(
      path.join(outDir, "index.html"),
      renderProject(data, current, prevProject, nextProject, related),
      "utf8"
    );
  }

  // Generate static 404 page
  fs.writeFileSync(
    path.join(DIST_DIR, "404.html"),
    renderNotFound(data.profile),
    "utf8"
  );

  // Generate static health endpoint payload (mapped from /health via vercel.json)
  const healthPayload = {
    status: "ok",
    service: "web-porto-static",
    owner: data.profile.full_name,
    portfolio_year: data.meta.portfolio_year,
    projects_count: rawProjects.length,
    skills_count: (data.skills ?? []).length,
    notes_count: (data.notes ?? []).length,
  };
  fs.writeFileSync(
    path.join(DIST_DIR, "health.json"),
    JSON.stringify(healthPayload, null, 2) + "\n",
    "utf8"
  );

  console.log(`Build selesai -> ${DIST_DIR}`);
  console.log(`  index.html         : 1`);
  console.log(`  projects/*/index   : ${projectViews.length}`);
  console.log(`  404.html           : 1`);
  console.log(`  health.json        : 1`);
}

main();
