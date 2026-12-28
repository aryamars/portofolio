use askama::Template;
use axum::{
    extract::{Path, State},
    http::StatusCode,
    response::{Html, IntoResponse},
    routing::get,
    Json, Router,
};
use serde::{Deserialize, Serialize};
use std::{
    net::SocketAddr,
    path::{Path as FsPath, PathBuf},
    sync::Arc,
};
use tower_http::services::ServeDir;

#[derive(Clone)]
struct AppState {
    portfolio: Arc<Portfolio>,
    assets_dir: PathBuf,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct Portfolio {
    meta: Meta,
    profile: Profile,
    summary: Summary,
    education: Vec<Education>,
    skills: Vec<Skill>,
    experience: Vec<Experience>,
    organizations: Vec<Organization>,
    committees: Vec<Committee>,
    projects: Vec<Project>,
    content_creation: ContentCreation,
    small_businesses: Vec<SmallBusiness>,
    contact: Contact,
    #[serde(default)]
    links_found: Vec<LinkFound>,
    #[serde(default)]
    notes: Vec<Note>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct Meta {
    source_pdf: String,
    total_pages: u32,
    language: String,
    portfolio_year: u32,
    extracted_at: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct EducationCurrent {
    institution: String,
    faculty: String,
    program: String,
    semester: u32,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct Profile {
    brand: String,
    greeting: String,
    full_name: String,
    display_name: String,
    role_tagline: String,
    education_current: EducationCurrent,
    avatar: String,
    about_photo: String,
    skills_photo: String,
    closing_illustration: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct Summary {
    about: String,
    skills_overview: String,
    closing_title: String,
    closing_message: String,
    cv_url: Option<String>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct Education {
    institution: String,
    period: String,
    faculty: Option<String>,
    major: String,
    description: String,
    image: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct Skill {
    name: String,
    level: u8,
    category: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct Experience {
    company: String,
    role: String,
    period: Option<String>,
    duration: Option<String>,
    description: String,
    image: String,
    page: u32,
    #[serde(default)]
    needs_review: bool,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct Organization {
    name: String,
    role: String,
    period: String,
    description: String,
    image: String,
    page: u32,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct Committee {
    name: String,
    role: String,
    period: String,
    description: String,
    image: String,
    page: u32,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct Project {
    slug: String,
    title: String,
    #[serde(default)]
    year: Option<u32>,
    category: String,
    featured: bool,
    short_description: String,
    description: String,
    tags: Vec<String>,
    repo_url: Option<String>,
    demo_url: Option<String>,
    image: String,
    #[serde(default)]
    #[allow(dead_code)]
    page: Option<u32>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct SocialPlatform {
    platform: String,
    handle: String,
    url: Option<String>,
    notes_from_screenshot: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct ContentCreation {
    title: String,
    subtitle: String,
    description: String,
    platforms: Vec<SocialPlatform>,
    page: u32,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct BusinessLink {
    platform: String,
    handle: String,
    url: Option<String>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct SmallBusiness {
    slug: String,
    name: String,
    handle: String,
    slogan: Option<String>,
    description: String,
    links: Vec<BusinessLink>,
    image: String,
    page: u32,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct Contact {
    email: Option<String>,
    phone: Option<String>,
    website: Option<String>,
    location: String,
    github: Option<String>,
    instagram: Option<String>,
    tiktok: Option<String>,
    youtube: Option<String>,
    cv_url: Option<String>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct LinkFound {
    label: String,
    url: String,
    source_page: u32,
    source_type: String,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct Note {
    severity: String,
    page: serde_json::Value,
    issue: String,
    detail: String,
}

// View structs carrying `image_exists` so missing assets render clean branded placeholders without 404 console noise.
#[derive(Debug, Clone)]
struct ExperienceView {
    company: String,
    role: String,
    meta_label: String,
    description: String,
    image: String,
    image_exists: bool,
    needs_review: bool,
}

#[derive(Debug, Clone)]
struct EducationView {
    institution: String,
    period: String,
    faculty: Option<String>,
    major: String,
    description: String,
    image: String,
    image_exists: bool,
}

#[derive(Debug, Clone)]
struct OrganizationView {
    name: String,
    role: String,
    period: String,
    description: String,
    image: String,
    image_exists: bool,
}

#[derive(Debug, Clone)]
struct CommitteeView {
    name: String,
    role: String,
    period: String,
    description: String,
    image: String,
    image_exists: bool,
}

#[derive(Debug, Clone)]
struct ProjectView {
    slug: String,
    title: String,
    year: Option<u32>,
    year_label: String,
    category: String,
    short_description: String,
    description: String,
    tags: Vec<String>,
    repo_url: Option<String>,
    demo_url: Option<String>,
    image: String,
    image_exists: bool,
}

#[derive(Debug, Clone)]
struct SmallBusinessView {
    name: String,
    handle: String,
    slogan: Option<String>,
    description: String,
    links: Vec<BusinessLink>,
    image: String,
    image_exists: bool,
}

#[derive(Debug, Clone)]
struct ProjectNav {
    slug: String,
    title: String,
}

#[derive(Template)]
#[template(path = "index.html")]
struct IndexTemplate {
    meta: Meta,
    profile: Profile,
    avatar_exists: bool,
    about_photo_exists: bool,
    skills_photo_exists: bool,
    closing_exists: bool,
    summary: Summary,
    education: Vec<EducationView>,
    skills: Vec<Skill>,
    experience: Vec<ExperienceView>,
    organizations: Vec<OrganizationView>,
    committees: Vec<CommitteeView>,
    featured_projects: Vec<ProjectView>,
    design_projects: Vec<ProjectView>,
    content_creation: ContentCreation,
    small_businesses: Vec<SmallBusinessView>,
    contact: Contact,
    total_projects: usize,
    total_experiences: usize,
}

#[derive(Template)]
#[template(path = "project.html")]
struct ProjectTemplate {
    profile: Profile,
    contact: Contact,
    meta: Meta,
    project: ProjectView,
    related: Vec<ProjectView>,
    prev_project: Option<ProjectNav>,
    next_project: Option<ProjectNav>,
}

fn asset_exists(assets_dir: &FsPath, web_path: &str) -> bool {
    let rel = web_path.trim_start_matches('/').trim_start_matches("assets/");
    if rel.is_empty() || rel.contains("..") {
        return false;
    }
    assets_dir.join(rel).is_file()
}

fn to_project_view(p: &Project, assets_dir: &FsPath) -> ProjectView {
    let year_label = p
        .year
        .map(|y| y.to_string())
        .unwrap_or_default();
    ProjectView {
        slug: p.slug.clone(),
        title: p.title.clone(),
        year: p.year,
        year_label,
        category: p.category.clone(),
        short_description: p.short_description.clone(),
        description: p.description.clone(),
        tags: p.tags.clone(),
        repo_url: p.repo_url.clone(),
        demo_url: p.demo_url.clone(),
        image: p.image.clone(),
        image_exists: asset_exists(assets_dir, &p.image),
    }
}

fn resolve_path(candidates: &[&str]) -> PathBuf {
    for c in candidates {
        let p = PathBuf::from(c);
        if p.exists() {
            return p;
        }
    }
    PathBuf::from(candidates[0])
}

async fn index_handler(State(state): State<AppState>) -> impl IntoResponse {
    let p = &state.portfolio;
    let assets_dir = &state.assets_dir;

    let education = p
        .education
        .iter()
        .map(|e| EducationView {
            institution: e.institution.clone(),
            period: e.period.clone(),
            faculty: e.faculty.clone(),
            major: e.major.clone(),
            description: e.description.clone(),
            image: e.image.clone(),
            image_exists: asset_exists(assets_dir, &e.image),
        })
        .collect();

    let experience: Vec<ExperienceView> = p
        .experience
        .iter()
        .map(|e| {
            let meta_label = match (&e.period, &e.duration) {
                (Some(per), Some(dur)) => format!("{per} · {dur}"),
                (Some(per), None) => per.clone(),
                (None, Some(dur)) => format!("Durasi {dur}"),
                (None, None) => "Pengalaman Kerja".to_string(),
            };
            ExperienceView {
                company: e.company.clone(),
                role: e.role.clone(),
                meta_label,
                description: e.description.clone(),
                image: e.image.clone(),
                image_exists: asset_exists(assets_dir, &e.image),
                needs_review: e.needs_review,
            }
        })
        .collect();

    let organizations = p
        .organizations
        .iter()
        .map(|o| OrganizationView {
            name: o.name.clone(),
            role: o.role.clone(),
            period: o.period.clone(),
            description: o.description.clone(),
            image: o.image.clone(),
            image_exists: asset_exists(assets_dir, &o.image),
        })
        .collect();

    let committees = p
        .committees
        .iter()
        .map(|c| CommitteeView {
            name: c.name.clone(),
            role: c.role.clone(),
            period: c.period.clone(),
            description: c.description.clone(),
            image: c.image.clone(),
            image_exists: asset_exists(assets_dir, &c.image),
        })
        .collect();

    let featured_projects = p
        .projects
        .iter()
        .filter(|pr| pr.featured)
        .map(|pr| to_project_view(pr, assets_dir))
        .collect();

    let design_projects = p
        .projects
        .iter()
        .filter(|pr| !pr.featured)
        .map(|pr| to_project_view(pr, assets_dir))
        .collect();

    let small_businesses = p
        .small_businesses
        .iter()
        .map(|b| SmallBusinessView {
            name: b.name.clone(),
            handle: b.handle.clone(),
            slogan: b.slogan.clone(),
            description: b.description.clone(),
            links: b.links.clone(),
            image: b.image.clone(),
            image_exists: asset_exists(assets_dir, &b.image),
        })
        .collect();

    let tpl = IndexTemplate {
        meta: p.meta.clone(),
        avatar_exists: asset_exists(assets_dir, &p.profile.avatar),
        about_photo_exists: asset_exists(assets_dir, &p.profile.about_photo),
        skills_photo_exists: asset_exists(assets_dir, &p.profile.skills_photo),
        closing_exists: asset_exists(assets_dir, &p.profile.closing_illustration),
        profile: p.profile.clone(),
        summary: p.summary.clone(),
        education,
        skills: p.skills.clone(),
        experience,
        organizations,
        committees,
        featured_projects,
        design_projects,
        content_creation: p.content_creation.clone(),
        small_businesses,
        contact: p.contact.clone(),
        total_projects: p.projects.len(),
        total_experiences: p.experience.len(),
    };

    match tpl.render() {
        Ok(html) => Html(html).into_response(),
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            format!("Template render error: {err}"),
        )
            .into_response(),
    }
}

async fn project_handler(
    State(state): State<AppState>,
    Path(slug): Path<String>,
) -> impl IntoResponse {
    let p = &state.portfolio;
    let assets_dir = &state.assets_dir;

    let Some(idx) = p.projects.iter().position(|item| item.slug == slug) else {
        let html = format!(
            "<!doctype html><html lang=\"id\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Proyek tidak ditemukan</title><link rel=\"stylesheet\" href=\"/assets/styles.css\"></head><body class=\"not-found-body\"><div class=\"not-found-card\"><span class=\"eyebrow\">404</span><h1>Proyek tidak ditemukan</h1><p>Slug <code>{}</code> tidak tersedia di data portofolio.</p><a class=\"btn btn-primary\" href=\"/#projects\">Kembali ke Portofolio</a></div></body></html>",
            slug
        );
        return (StatusCode::NOT_FOUND, Html(html)).into_response();
    };

    let current = &p.projects[idx];
    let prev_project = if idx > 0 {
        Some(ProjectNav {
            slug: p.projects[idx - 1].slug.clone(),
            title: p.projects[idx - 1].title.clone(),
        })
    } else {
        None
    };
    let next_project = if idx + 1 < p.projects.len() {
        Some(ProjectNav {
            slug: p.projects[idx + 1].slug.clone(),
            title: p.projects[idx + 1].title.clone(),
        })
    } else {
        None
    };

    let related: Vec<ProjectView> = p
        .projects
        .iter()
        .enumerate()
        .filter(|(i, item)| *i != idx && item.featured == current.featured)
        .take(3)
        .map(|(_, item)| to_project_view(item, assets_dir))
        .collect();

    let tpl = ProjectTemplate {
        profile: p.profile.clone(),
        contact: p.contact.clone(),
        meta: p.meta.clone(),
        project: to_project_view(current, assets_dir),
        related,
        prev_project,
        next_project,
    };

    match tpl.render() {
        Ok(html) => Html(html).into_response(),
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            format!("Template render error: {err}"),
        )
            .into_response(),
    }
}

async fn health_handler(State(state): State<AppState>) -> impl IntoResponse {
    Json(serde_json::json!({
        "status": "ok",
        "service": "web-porto",
        "owner": state.portfolio.profile.full_name,
        "portfolio_year": state.portfolio.meta.portfolio_year,
        "projects_count": state.portfolio.projects.len(),
        "skills_count": state.portfolio.skills.len(),
        "notes_count": state.portfolio.notes.len()
    }))
}

#[tokio::main]
async fn main() {
    let data_path = resolve_path(&[
        "../data/portfolio.json",
        "data/portfolio.json",
        "porto-rust/data/portfolio.json",
    ]);
    let assets_dir = resolve_path(&["../assets", "assets", "porto-rust/assets"]);

    let raw = std::fs::read_to_string(&data_path)
        .unwrap_or_else(|e| panic!("Gagal membaca {}: {e}", data_path.display()));
    let portfolio: Portfolio = serde_json::from_str(&raw)
        .unwrap_or_else(|e| panic!("JSON tidak valid di {}: {e}", data_path.display()));

    let state = AppState {
        portfolio: Arc::new(portfolio),
        assets_dir: assets_dir.clone(),
    };

    let app = Router::new()
        .route("/", get(index_handler))
        .route("/projects/{slug}", get(project_handler))
        .route("/health", get(health_handler))
        .nest_service("/assets", ServeDir::new(&assets_dir))
        .with_state(state);

    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|s| s.parse().ok())
        .unwrap_or(3000);
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    println!("web-porto berjalan di http://{addr}");
    println!("  data   : {}", data_path.display());
    println!("  assets : {}", assets_dir.display());

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Gagal bind port");
    axum::serve(listener, app).await.expect("Server error");
}
