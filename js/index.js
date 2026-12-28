// WRITE YOUR JS CODE HERE

const NASA_KEY = "DEMO_KEY";
const APOD_URL = "https://api.nasa.gov/planetary/apod";
const LAUNCHES_URL = "https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=10";
const PLANETS_URL = "https://solar-system-opendata-proxy.vercel.app/api/planets";
const $ = (id) => document.getElementById(id);
const escapeHTML = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

async function getJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}

const navLinks = document.querySelectorAll(".nav-link");
const sections = document.querySelectorAll(".app-section");
const sidebar = $("sidebar");

const overlay = document.createElement("div");
overlay.className = "sidebar-overlay hidden lg:hidden";
document.body.appendChild(overlay);

function setSidebar(open) {
  sidebar.classList.toggle("sidebar-open", open);
  overlay.classList.toggle("hidden", !open);
}

function showSection(name) {
  sections.forEach((s) => s.classList.toggle("hidden", s.dataset.section !== name));
  navLinks.forEach((link) => {
    const active = link.dataset.section === name;
    link.classList.toggle("bg-blue-500/10", active);
    link.classList.toggle("text-blue-400", active);
    link.classList.toggle("text-slate-300", !active);
    link.classList.toggle("hover:bg-slate-800", !active);
  });
  setSidebar(false);
}

navLinks.forEach((link) =>
  link.addEventListener("click", (e) => {
    e.preventDefault();
    showSection(link.dataset.section);
  }));
$("sidebar-toggle").addEventListener("click", () => setSidebar(true));
overlay.addEventListener("click", () => setSidebar(false));

const dateInput = $("apod-date-input");
const dateLabel = dateInput.parentElement.querySelector("span");
const apodImage = $("apod-image");
const fullResButton = $("apod-image-container").querySelector("button");
let fullResUrl = "";
let apodRequest = 0;

const formatDay = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US",
    { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

dateInput.max = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());

function setDateInput(iso) {
  dateInput.value = iso;
  dateLabel.textContent = formatDay(iso);
}

async function loadApod(date) {
  const requestId = ++apodRequest;
  $("apod-loading").classList.remove("hidden");
  apodImage.classList.add("hidden");
  $("apod-video")?.remove();

  try {
    const params = new URLSearchParams({ api_key: NASA_KEY, thumbs: "true" });
    if (date) params.set("date", date);
    const data = await getJSON(`${APOD_URL}?${params}`);
    if (requestId !== apodRequest) return;

    setDateInput(data.date);
    $("apod-date").textContent = `Astronomy Picture of the Day - ${formatDay(data.date)}`;
    $("apod-title").textContent = data.title;
    $("apod-explanation").textContent = data.explanation;
    $("apod-date-detail").textContent = data.date;
    $("apod-date-info").textContent = data.date;
    $("apod-media-type").textContent = data.media_type;
    $("apod-copyright").textContent = data.copyright ? `© ${data.copyright.trim()}` : "";

    fullResUrl = data.hdurl || data.url || "";
    const isVideo = data.media_type === "video";
    fullResButton.parentElement.parentElement.classList.toggle("hidden", isVideo);

    if (isVideo && data.url) {
      const video = document.createElement(data.url.endsWith(".mp4") ? "video" : "iframe");
      video.id = "apod-video";
      video.className = "w-full h-full";
      video.src = data.url;
      video.controls = true;
      video.allowFullscreen = true;
      $("apod-image-container").appendChild(video);
    } else {
      apodImage.src = data.url || "images/placeholder.webp";
      apodImage.alt = data.title;
      apodImage.classList.remove("hidden");
    }
  } catch (error) {
    if (requestId !== apodRequest) return;
    fullResUrl = "";
    $("apod-title").textContent = "Couldn't load the picture";
    $("apod-explanation").textContent = `${error.message}. Please try again.`;
    $("apod-copyright").textContent = "";
    apodImage.src = "images/placeholder.webp";
    apodImage.classList.remove("hidden");
  } finally {
    if (requestId === apodRequest) $("apod-loading").classList.add("hidden");
  }
}

dateInput.addEventListener("change", () => {
  if (dateInput.value) dateLabel.textContent = formatDay(dateInput.value);
});
$("load-date-btn").addEventListener("click", () => loadApod(dateInput.value));
$("today-apod-btn").addEventListener("click", () => loadApod());
fullResButton.addEventListener("click", () => {
  if (fullResUrl) window.open(fullResUrl, "_blank", "noopener");
});

function launchInfo(launch) {
  const net = new Date(launch.net);
  return {
    name: launch.name,
    status: launch.status?.abbrev ?? "TBD",
    provider: launch.launch_service_provider?.name ?? "Unknown",
    rocket: launch.rocket?.configuration?.name ?? "Unknown",
    location: launch.pad?.location?.name ?? "Unknown",
    country: launch.pad?.country?.name ?? launch.pad?.location?.country?.name ?? "Unknown",
    description: launch.mission?.description ?? "No mission description yet.",
    image: launch.image?.image_url ?? "images/launch-placeholder.png",
    date: net.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    time: `${net.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC`,
    daysLeft: Math.max(0, Math.floor((net - Date.now()) / 86400000)),
  };
}

const BADGE_CLASSES = { Go: "bg-green-500/90", TBC: "bg-yellow-500/90", TBD: "bg-blue-500/90" };

const badge = (status) =>
  `<span class="px-3 py-1 ${BADGE_CLASSES[status] ?? ""} text-white backdrop-blur-sm rounded-full text-xs font-semibold">${escapeHTML(status)}</span>`;

const detail = (icon, label, value) => `
  <div class="bg-slate-900/50 rounded-xl p-4">
    <p class="text-xs text-slate-400 mb-1 flex items-center gap-2"><i class="fas ${icon}"></i> ${label}</p>
    <p class="font-semibold text-sm">${escapeHTML(value)}</p>
  </div>`;

function featuredTemplate(l) {
  return `
  <div class="relative bg-slate-800/30 border border-slate-700 rounded-3xl overflow-hidden group hover:border-blue-500/50 transition-all">
    <div class="absolute inset-0 bg-linear-to-r from-blue-500/10 via-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
    <div class="relative grid grid-cols-1 lg:grid-cols-2 gap-6 p-8">
      <div>
        <div class="flex items-center gap-3 mb-4">
          <span class="px-4 py-1.5 bg-blue-500/20 text-blue-400 rounded-full text-sm font-semibold"><i class="fas fa-star mr-2"></i>Featured Launch</span>
          ${badge(l.status)}
        </div>
        <h3 class="text-3xl font-bold mb-3 leading-tight">${escapeHTML(l.name)}</h3>
        <div class="flex flex-col xl:flex-row xl:items-center gap-4 mb-6 text-slate-400">
          <div class="flex items-center gap-2"><i class="fas fa-building"></i><span>${escapeHTML(l.provider)}</span></div>
          <div class="flex items-center gap-2"><i class="fas fa-rocket"></i><span>${escapeHTML(l.rocket)}</span></div>
        </div>
        <div class="inline-flex items-center gap-3 px-6 py-3 bg-linear-to-r from-blue-500/20 to-purple-500/20 rounded-xl mb-6">
          <i class="fas fa-clock text-2xl text-blue-400"></i>
          <div>
            <p class="text-2xl font-bold text-blue-400">${l.daysLeft}</p>
            <p class="text-xs text-slate-400">Days Until Launch</p>
          </div>
        </div>
        <div class="grid xl:grid-cols-2 gap-4 mb-6">
          ${detail("fa-calendar", "Launch Date", l.date)}
          ${detail("fa-clock", "Launch Time", l.time)}
          ${detail("fa-map-marker-alt", "Location", l.location)}
          ${detail("fa-globe", "Country", l.country)}
        </div>
        <p class="text-slate-300 leading-relaxed mb-6">${escapeHTML(l.description)}</p>
        <div class="flex gap-3">
          <button class="flex-1 px-6 py-3 bg-blue-500 rounded-xl hover:bg-blue-600 transition-colors font-semibold"><i class="fas fa-info-circle mr-2"></i>View Full Details</button>
          <button class="px-4 py-3 bg-slate-700 rounded-xl hover:bg-slate-600 transition-colors"><i class="far fa-heart"></i></button>
          <button class="px-4 py-3 bg-slate-700 rounded-xl hover:bg-slate-600 transition-colors"><i class="fas fa-bell"></i></button>
        </div>
      </div>
      <img class="w-full h-full min-h-[400px] object-cover rounded-2xl" src="${escapeHTML(l.image)}" alt="${escapeHTML(l.name)}">
    </div>
  </div>`;
}

const row = (icon, value) => `
  <div class="flex items-center gap-2 text-sm">
    <i class="fas ${icon} text-slate-500 w-4"></i>
    <span class="text-slate-300 line-clamp-1">${escapeHTML(value)}</span>
  </div>`;

function cardTemplate(l) {
  return `
  <div class="bg-slate-800/50 border border-slate-700 rounded-2xl overflow-hidden hover:border-blue-500/30 transition-all group cursor-pointer">
    <div class="relative h-48 bg-slate-900/50 overflow-hidden">
      <img class="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" src="${escapeHTML(l.image)}" alt="${escapeHTML(l.name)}" loading="lazy">
      <div class="absolute top-3 right-3">${badge(l.status)}</div>
    </div>
    <div class="p-5">
      <h4 class="font-bold text-lg mb-2 line-clamp-2 group-hover:text-blue-400 transition-colors">${escapeHTML(l.name)}</h4>
      <p class="text-sm text-slate-400 mb-3 flex items-center gap-2"><i class="fas fa-building text-xs"></i> ${escapeHTML(l.provider)}</p>
      <div class="space-y-2 mb-4">
        ${row("fa-calendar", l.date)}
        ${row("fa-clock", l.time)}
        ${row("fa-rocket", l.rocket)}
        ${row("fa-map-marker-alt", l.location)}
      </div>
      <div class="flex items-center gap-2 pt-4 border-t border-slate-700">
        <button class="flex-1 px-4 py-2 bg-slate-700 rounded-lg hover:bg-slate-600 transition-colors text-sm font-semibold">Details</button>
        <button class="px-3 py-2 bg-slate-700 rounded-lg hover:bg-slate-600 transition-colors"><i class="far fa-heart"></i></button>
      </div>
    </div>
  </div>`;
}

function showMessage(container, text) {
  container.innerHTML = `<p class="col-span-full text-center text-slate-400 py-12">${escapeHTML(text)}</p>`;
}

async function loadLaunches() {
  const featured = $("featured-launch");
  const grid = $("launches-grid");
  featured.innerHTML = "";
  showMessage(grid, "Loading launches...");

  try {
    const data = await getJSON(LAUNCHES_URL);
    const launches = data.results.map(launchInfo);
    $("launches-count").textContent = `${launches.length} Launches`;
    $("launches-count-mobile").textContent = launches.length;
    if (!launches.length) return showMessage(grid, "No upcoming launches.");

    const [first, ...rest] = launches;
    featured.innerHTML = featuredTemplate(first);
    grid.innerHTML = rest.map(cardTemplate).join("");
  } catch (error) {
    showMessage(grid, `Couldn't load launches: ${error.message}`);
  }
}

const AU_KM = 149597870.7;
const EARTH_MASS = 5.97237e24;

const PLANETS = {
  mercury: { color: "#6b7280", type: "Terrestrial", text: "The smallest planet and the closest to the Sun." },
  venus: { color: "#fb923c", type: "Terrestrial", text: "The hottest planet, wrapped in thick clouds of sulfuric acid." },
  earth: { color: "#3b82f6", type: "Terrestrial", text: "Our home, and the only world known to harbor life." },
  mars: { color: "#ef4444", type: "Terrestrial", text: "The Red Planet, home to the giant volcano Olympus Mons." },
  jupiter: { color: "#fdba74", type: "Gas Giant", text: "The largest planet, famous for its Great Red Spot." },
  saturn: { color: "#fde047", type: "Gas Giant", text: "A gas giant known for its bright ring system." },
  uranus: { color: "#22d3ee", type: "Ice Giant", text: "An ice giant that spins tipped on its side." },
  neptune: { color: "#2563eb", type: "Ice Giant", text: "The farthest planet, with very strong winds." },
};

let planets = {};
let selectedPlanet = "earth";

const TYPE_STYLES = {
  "Terrestrial": "background-color:rgba(249,115,22,0.5);color:#fb923c",
  "Gas Giant": "background-color:rgba(168,85,247,0.5);color:#c084fc",
  "Ice Giant": "background-color:rgba(59,130,246,0.5);color:#60a5fa",
};

const fixed = (value, digits) =>
  Number.isFinite(value)
    ? value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })
    : "N/A";

const num = (value, digits = 2) =>
  Number.isFinite(value) ? value.toLocaleString("en-US", { maximumFractionDigits: digits }) : "N/A";
const millionKm = (km) => (km ? `${num(km / 1e6, 1)}M km` : "N/A");
const massKg = (p) => (p.mass ? p.mass.massValue * 10 ** p.mass.massExponent : NaN);
const period = (days) =>
  !days ? "N/A" : days < 365 ? `${fixed(days, 0)} days` : `${fixed(days / 365.25, 1)} years`;

function showPlanet(id) {
  selectedPlanet = id;
  const image = $("planet-detail-image");
  image.src = `images/${id}.png`;
  image.alt = id;
  $("planet-detail-name").textContent = id[0].toUpperCase() + id.slice(1);
  $("planet-detail-description").textContent = PLANETS[id].text;

  const p = planets[id];
  if (!p) return;

  const set = (element, value) => ($(element).textContent = value);
  set("planet-distance", millionKm(p.semimajorAxis));
  set("planet-radius", `${p.meanRadius ?? "N/A"} km`);
  set("planet-mass", p.mass ? `${p.mass.massValue} × 10^${p.mass.massExponent} kg` : "N/A");
  set("planet-density", `${num(p.density)} g/cm³`);
  set("planet-orbital-period", period(p.sideralOrbit));
  set("planet-rotation", `${num(Math.abs(p.sideralRotation))} hours`);
  set("planet-moons", p.moons?.length ?? 0);
  set("planet-gravity", `${num(p.gravity)} m/s²`);
  set("planet-discoverer", p.discoveredBy || "Known since antiquity");
  set("planet-discovery-date", p.discoveryDate || "Ancient times");
  set("planet-body-type", p.bodyType || "Planet");
  set("planet-volume", p.vol ? `${p.vol.volValue} × 10^${p.vol.volExponent} km³` : "N/A");
  set("planet-perihelion", millionKm(p.perihelion));
  set("planet-aphelion", millionKm(p.aphelion));
  set("planet-eccentricity", num(p.eccentricity, 4));
  set("planet-inclination", `${num(p.inclination)}°`);
  set("planet-axial-tilt", `${num(p.axialTilt)}°`);
  set("planet-temp", p.avgTemp ? `${num(p.avgTemp - 273.15, 0)}°C` : "N/A");
  set("planet-escape", p.escape ? `${num(p.escape / 1000)} km/s` : "N/A");

  const facts = [
    `Mass: ${p.mass ? `${p.mass.massValue} × 10^${p.mass.massExponent} kg` : "N/A"}`,
    `Surface gravity: ${p.gravity ?? "N/A"} m/s²`,
    `Density: ${p.density ?? "N/A"} g/cm³`,
    `Moons: ${p.moons?.length ?? 0}`,
  ];
  $("planet-facts").innerHTML = facts.map((fact) => `
    <li class="flex items-start">
      <i class="fas fa-check text-green-400 mt-1 mr-2"></i>
      <span class="text-slate-300">${fact}</span>
    </li>`).join("");
}

function renderTable() {
  const cell = (value) =>
    `<td class="px-4 md:px-6 py-3 md:py-4 text-slate-300 text-sm md:text-base whitespace-nowrap">${value}</td>`;

  $("planet-comparison-tbody").innerHTML = Object.keys(planets)
    .map((id) => {
      const p = planets[id];
      return `
      <tr class="hover:bg-slate-800/30 transition-colors ${id === "earth" ? "bg-blue-500/5" : ""}">
        <td class="px-4 md:px-6 py-3 md:py-4 sticky left-0 bg-slate-800 z-10">
          <div class="flex items-center space-x-2">
            <div class="w-6 h-6 md:w-8 md:h-8 rounded-full shrink-0" style="background-color:${PLANETS[id].color}"></div>
            <span class="font-semibold text-sm md:text-base">${escapeHTML(p.englishName)}</span>
          </div>
        </td>
        ${cell(fixed(p.semimajorAxis / AU_KM, 2))}
        ${cell(num(p.meanRadius * 2, 0))}
        ${cell(fixed(massKg(p) / EARTH_MASS, 3))}
        ${cell(period(p.sideralOrbit))}
        ${cell(p.moons?.length ?? 0)}
        ${cell(`<span class="px-2 py-1 rounded text-xs" style="${TYPE_STYLES[PLANETS[id].type]}">${PLANETS[id].type}</span>`)}
      </tr>`;
    })
    .join("");
}

function orderCards() {
  Object.keys(planets).forEach((id) => {
    const card = document.querySelector(`.planet-card[data-planet-id="${id}"]`);
    card.querySelector("p").textContent = `${fixed(planets[id].semimajorAxis / AU_KM, 2)} AU`;
    $("planets-grid").appendChild(card);
  });
}

async function loadPlanets() {
  try {
    const data = await getJSON(PLANETS_URL);
    const bodies = Array.isArray(data) ? data : (data.bodies ?? data.planets ?? data.data ?? []);
    bodies.forEach((body) => {
      const id = body.englishName?.toLowerCase();
      if (PLANETS[id]) planets[id] = body;
    });
    if (!Object.keys(planets).length) throw new Error("Unexpected response shape");
    orderCards();
    renderTable();
    showPlanet(selectedPlanet);
  } catch (error) {
    $("planet-detail-description").textContent = `Couldn't load planet data: ${error.message}`;
  }
}

document.querySelectorAll(".planet-card").forEach((card) =>
  card.addEventListener("click", () => showPlanet(card.dataset.planetId)));

document.querySelectorAll("#planets button").forEach((button) => {
  if (button.textContent.includes("Learn More")) {
    button.addEventListener("click", () =>
      window.open(`https://en.wikipedia.org/wiki/${selectedPlanet}_(planet)`, "_blank", "noopener"));
  }
});

loadApod();
loadLaunches();
loadPlanets();