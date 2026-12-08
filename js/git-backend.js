// js/git-backend.js
// GitHub-databackend: leest/schrijft data/obeya.json in een los data-repo via
// de GitHub REST API, zodat teamleden buiten deze ene browser om kunnen
// samenwerken. Elke opslag wordt een git-commit — dat geeft "wie wijzigde
// wat, wanneer" vrijwel gratis via git-log, zonder dat daar iets voor
// gebouwd hoeft te worden. Zie ROADMAP.md idee 4+49.
//
// Bewust een dunne, geïsoleerde laag: alle GitHub-specifieke details (API-
// vorm, base64-codering, sha-gebaseerde conflictdetectie) leven hier en
// alleen hier, zodat een latere overstap naar een andere git-provider (zelf
// gehost Gitea/Forgejo, Codeberg, ...) een beperkte wijziging blijft — de
// rest van de app kent alleen isConfigured/testConnection/
// loadRemoteDataset/saveRemoteDataset.
//
// Authenticatie: een fine-grained Personal Access Token, door de gebruiker
// zelf aangemaakt (scope: alleen dit ene repo, Contents read/write) en
// lokaal in déze browser bewaard — nooit naar een ander adres dan
// api.github.com gestuurd. Geen eigen server nodig voor v1 (geen OAuth-
// tokenuitwisseling, dus ook geen CORS-obstakel zoals bij de Asana-analyse).

const ObeyaGitBackend = (function () {
  'use strict';

  // Instellingen en token bewust apart. Het zijn twee verschillende dingen:
  // eigenaar/repo/branch/pad zijn geen geheim en veranderen vrijwel nooit, het
  // token is een geheim dat een wachtwoordbeheerder hoort te bewaren. Stonden
  // ze samen, dan verdween ook de eigenaar zodra het token ontbrak — en mocht
  // je dus elke keer opnieuw invullen.
  const SETTINGS_KEY = 'obeya-git-settings';
  const TOKEN_KEY = 'obeya-git-token';
  // Wie er achter het token zit (GitHub-login + naam), vastgelegd na een
  // geslaagde verbindingstest. Staat altijd naast het token, in dezelfde
  // opslag: bij een ander token hoort mogelijk iemand anders.
  const IDENTITY_KEY = 'obeya-git-identity';
  // Tot september 2026 stond alles in één sleutel; die wordt hieronder
  // eenmalig overgezet en daarna opgeruimd.
  const CONFIG_KEY = 'obeya-git-backend-config';
  const API_BASE = 'https://api.github.com';
  const API_VERSION = '2022-11-28';

  // --- config (owner/repo/branch/path/token) --------------------------

  function lees(opslag, sleutel) {
    try {
      return opslag.getItem(sleutel);
    } catch (err) {
      return null; // privémodus of geblokkeerde opslag
    }
  }

  function schrijf(opslag, sleutel, waarde) {
    try {
      opslag.setItem(sleutel, waarde);
    } catch (err) {
      console.warn('Kon niet opslaan in deze browser:', err);
    }
  }

  function wis(opslag, sleutel) {
    try {
      opslag.removeItem(sleutel);
    } catch (err) {
      // niets te wissen
    }
  }

  // De oude, samengevoegde sleutel eenmalig overzetten.
  function migreerOudeConfig() {
    const raw = lees(localStorage, CONFIG_KEY);
    if (!raw) return;
    try {
      const oud = JSON.parse(raw);
      if (oud && (oud.owner || oud.repo)) {
        schrijf(localStorage, SETTINGS_KEY, JSON.stringify({
          owner: oud.owner || '', repo: oud.repo || '',
          branch: oud.branch || 'main', path: oud.path || 'data/obeya.json',
        }));
      }
      if (oud && oud.token) schrijf(localStorage, TOKEN_KEY, oud.token);
    } catch (err) {
      console.warn('Kon de oude git-configuratie niet overzetten:', err);
    }
    wis(localStorage, CONFIG_KEY);
  }

  // Alleen de niet-geheime instellingen. Deze zijn er ook als er (nog) geen
  // token is, zodat het formulier altijd ingevuld kan openen. Niemand krijgt
  // een bord vooraf ingevuld: de app is openbaar, en in de broncode staat geen
  // enkel team of repo. Teamleden openen de link uit Team en opslag
  // (#/verbinden/<organisatie>/<repo>); die zet het adres in deze browser.
  function getSettings() {
    migreerOudeConfig();
    let opgeslagen = {};
    try {
      opgeslagen = JSON.parse(lees(localStorage, SETTINGS_KEY) || '{}') || {};
    } catch (err) {
      console.warn('Kon git-instellingen niet lezen:', err);
    }
    return {
      owner: opgeslagen.owner || '',
      repo: opgeslagen.repo || '',
      branch: opgeslagen.branch || 'main',
      path: opgeslagen.path || 'data/obeya.json',
    };
  }

  // Het token staat in localStorage wanneer de gebruiker koos voor onthouden,
  // anders in sessionStorage: dan is het weg zodra de browser sluit en vult de
  // wachtwoordbeheerder het de volgende keer opnieuw in.
  function getToken() {
    migreerOudeConfig();
    return lees(sessionStorage, TOKEN_KEY) || lees(localStorage, TOKEN_KEY) || '';
  }

  function isTokenRemembered() {
    return !!lees(localStorage, TOKEN_KEY);
  }

  function getConfig() {
    const settings = getSettings();
    const token = getToken();
    if (!settings.owner || !settings.repo || !token) return null;
    return { owner: settings.owner, repo: settings.repo, branch: settings.branch, path: settings.path, token };
  }

  // Mensen plakken hier begrijpelijk vaak de hele GitHub-URL uit de
  // adresbalk i.p.v. alleen de repo-naam — herken dat patroon en haal er
  // automatisch de kale eigenaar/repo uit, in plaats van pas bij de eerste
  // API-aanroep een cryptische "Not Found" te tonen.
  function parseOwnerRepoFromUrl(str) {
    const match = String(str || '').trim().match(/github\.com\/([^/\s]+)\/([^/\s]+?)(\.git)?\/?$/i);
    if (!match) return null;
    return { owner: match[1], repo: match[2] };
  }

  function setConfig(config) {
    let owner = (config.owner || '').trim();
    let repo = (config.repo || '').trim();
    const fromUrl = parseOwnerRepoFromUrl(repo) || parseOwnerRepoFromUrl(owner);
    if (fromUrl) {
      // Eigenaar alleen overnemen als dat veld zelf ook een URL was (of leeg)
      // — een bewust apart ingevulde eigenaar blijft dan ongemoeid.
      if (!owner || parseOwnerRepoFromUrl(owner)) owner = fromUrl.owner;
      repo = fromUrl.repo;
    }
    const clean = {
      owner,
      repo,
      branch: (config.branch || 'main').trim() || 'main',
      path: (config.path || 'data/obeya.json').trim() || 'data/obeya.json',
      token: (config.token || '').trim(),
    };
    schrijf(localStorage, SETTINGS_KEY, JSON.stringify({
      owner: clean.owner, repo: clean.repo, branch: clean.branch, path: clean.path,
    }));
    if (clean.token) {
      // remember bepaalt of het token deze browser overleeft; standaard niet,
      // want de app staat op een publiek bereikbare URL en een
      // wachtwoordbeheerder invullen kost één klik.
      const onthouden = config.remember === true;
      const vorigToken = getToken();
      schrijf(onthouden ? localStorage : sessionStorage, TOKEN_KEY, clean.token);
      wis(onthouden ? sessionStorage : localStorage, TOKEN_KEY);
      const identiteit = clean.token === vorigToken ? getIdentity() : null;
      wis(localStorage, IDENTITY_KEY);
      wis(sessionStorage, IDENTITY_KEY);
      if (identiteit) setIdentity(identiteit);
    }
    wis(localStorage, CONFIG_KEY);
    return clean;
  }

  function getIdentity() {
    const raw = lees(sessionStorage, IDENTITY_KEY) || lees(localStorage, IDENTITY_KEY);
    if (!raw) return null;
    try {
      const id = JSON.parse(raw);
      return id && id.login ? { login: id.login, name: id.name || id.login } : null;
    } catch (err) {
      return null;
    }
  }

  // Bewaard in dezelfde opslag als het token: een token dat alleen deze
  // sessie geldt, laat ook geen naam achter in de blijvende opslag.
  function setIdentity(user) {
    wis(localStorage, IDENTITY_KEY);
    wis(sessionStorage, IDENTITY_KEY);
    if (!user || !user.login) return;
    const opslag = isTokenRemembered() ? localStorage : sessionStorage;
    schrijf(opslag, IDENTITY_KEY, JSON.stringify({ login: user.login, name: user.name || user.login }));
  }

  function clearConfig() {
    wis(localStorage, SETTINGS_KEY);
    wis(localStorage, TOKEN_KEY);
    wis(sessionStorage, TOKEN_KEY);
    wis(localStorage, IDENTITY_KEY);
    wis(sessionStorage, IDENTITY_KEY);
    localStorage.removeItem(CONFIG_KEY);
  }

  function isConfigured() {
    return !!getConfig();
  }

  // --- utf-8-veilige base64 --------------------------------------------
  // btoa/atob werken alleen op Latin1 (byte-waarden 0-255); onze data bevat
  // Nederlandse diakrieten (ë, ï, ü) en emoji (📌) die daar meteen op
  // breken. Via TextEncoder/TextDecoder omweg over een byte-array.

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    bytes.forEach((b) => { binary += String.fromCharCode(b); });
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    const binary = atob(b64.replace(/[\n\r]/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  // --- low-level request --------------------------------------------------

  // opts: { accept, cache }. cache 'no-cache' laat de browser bij GitHub
  // navragen of zijn kopie nog klopt (GitHub zegt "60 seconden bewaren");
  // een ongewijzigd antwoord (304) telt bij GitHub niet mee voor de limiet.
  async function request(config, method, path, body, opts) {
    const o = opts || {};
    let res;
    try {
      res = await fetch(`${API_BASE}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${config.token}`,
          Accept: o.accept || 'application/vnd.github+json',
          'X-GitHub-Api-Version': API_VERSION,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        ...(o.cache ? { cache: o.cache } : {}),
      });
    } catch (err) {
      // Netwerkfout (geen verbinding, CORS, etc.) — geen HTTP-status
      // beschikbaar, apart van een fout-antwoord van GitHub zelf.
      return { ok: false, status: 0, json: null, networkError: true };
    }
    let json = null;
    try { json = await res.json(); } catch (err) { /* leeg antwoord, bv. bij sommige foutcodes */ }
    return { ok: res.ok, status: res.status, json };
  }

  function errorFor(status) {
    if (status === 0) return 'network';
    if (status === 401) return 'invalid-token';
    if (status === 403) return 'forbidden';
    if (status === 404) return 'not-found';
    return 'unknown';
  }

  function repoPath(cfg) {
    return `/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`;
  }

  function contentsPath(cfg) {
    return `${repoPath(cfg)}/contents/${cfg.path}`;
  }

  // GitHub antwoordt "Not Found" op zowel een ontbrekend bestand als een
  // privé-repo waar het token niet bij mag (om niet te verklappen dat het
  // repo bestaat). Zoek stap voor stap uit welke van de twee het is, zodat
  // de melding zegt wat er te doen valt.
  async function diagnoseNotFound(cfg) {
    const repo = await request(cfg, 'GET', repoPath(cfg));
    if (repo.status === 404) return 'no-repo-access';
    const branch = await request(cfg, 'GET', `${repoPath(cfg)}/branches/${encodeURIComponent(cfg.branch)}`);
    if (branch.status === 404) return 'branch-not-found';
    return 'file-not-found';
  }

  // --- publieke acties ------------------------------------------------

  // De teams in de organisatie die eigenaar is van het data-repo, om er in de
  // instellingen een te kiezen (idee 113). Het token heeft daarvoor het
  // organisatierecht "Members: Read-only" nodig. Een persoonlijk account heeft
  // geen teams: GitHub antwoordt dan 404 (no-org).
  async function listOrgTeams(config) {
    const cfg = config || getConfig();
    if (!cfg) return { ok: false, error: 'not-configured' };
    const teams = [];
    for (let page = 1; page <= 10; page++) {
      const r = await request(cfg, 'GET', `/orgs/${encodeURIComponent(cfg.owner)}/teams?per_page=100&page=${page}`);
      if (!r.ok) {
        const error = r.status === 403 ? 'no-permission' : r.status === 404 ? 'no-org' : errorFor(r.status);
        return { ok: false, error, status: r.status };
      }
      const lijst = Array.isArray(r.json) ? r.json : [];
      lijst.forEach((t) => {
        if (t && t.slug) teams.push({ slug: String(t.slug), name: String(t.name || t.slug), parent: t.parent && t.parent.slug ? String(t.parent.slug) : '' });
      });
      if (lijst.length < 100) break;
    }
    return { ok: true, teams };
  }

  // Wie mag bevestigen bij het team dat bij het bord hoort (config.githubTeam):
  // heeft dat team zelf "bevestig" in de naam, dan dat team; anders het
  // subteam daaronder met "bevestig" in de naam (precies "bevestigers" gaat
  // voor). Zo werkt zowel "Team A › bevestigers" als een los team.
  const BEVESTIG = /bevestig/i;
  async function findConfirmTeam(slug, config) {
    const cfg = config || getConfig();
    if (!cfg) return { ok: false, error: 'not-configured' };
    const fout = (r) => ({ ok: false, error: r.status === 403 ? 'no-permission' : r.status === 404 ? 'no-team' : errorFor(r.status), status: r.status });
    const team = await request(cfg, 'GET', `/orgs/${encodeURIComponent(cfg.owner)}/teams/${encodeURIComponent(slug)}`);
    if (!team.ok) return fout(team);
    const naam = String((team.json && team.json.name) || slug);
    if (BEVESTIG.test(naam) || BEVESTIG.test(slug)) return { ok: true, slug: String((team.json && team.json.slug) || slug), name: naam, parentName: '' };
    const sub = await request(cfg, 'GET', `/orgs/${encodeURIComponent(cfg.owner)}/teams/${encodeURIComponent(slug)}/teams?per_page=100`);
    if (!sub.ok) return fout(sub);
    const kandidaten = (Array.isArray(sub.json) ? sub.json : []).filter((t) => t && t.slug && (BEVESTIG.test(t.name || '') || BEVESTIG.test(t.slug)));
    const precies = kandidaten.filter((t) => String(t.name || '').trim().toLowerCase() === 'bevestigers');
    const gekozen = precies.length === 1 ? precies[0] : kandidaten.length === 1 ? kandidaten[0] : null;
    if (!gekozen) return { ok: false, error: kandidaten.length ? 'ambiguous' : 'no-confirm-team', parentName: naam };
    return { ok: true, slug: String(gekozen.slug), name: String(gekozen.name || gekozen.slug), parentName: naam };
  }

  // Welk recht het team van het bord en zijn subteams hebben op het data-repo
  // (een recht van het hoofdteam erven de subteams). Zonder schrijfrecht kan
  // een nieuw lid geen sleutel voor het repo maken: GitHub toont het repo dan
  // niet. Het token heeft daarvoor "Members: Read-only" nodig, zoals voor de
  // bevestigers. access: 'write' (Write, Maintain of Admin), 'read' of 'none'.
  async function teamsRepoAccess(slug, config) {
    const cfg = config || getConfig();
    if (!cfg) return { ok: false, error: 'not-configured' };
    const org = encodeURIComponent(cfg.owner);
    const fout = (r) => ({ ok: false, error: r.status === 403 ? 'no-permission' : r.status === 404 ? 'no-team' : errorFor(r.status), status: r.status });
    const team = await request(cfg, 'GET', `/orgs/${org}/teams/${encodeURIComponent(slug)}`);
    if (!team.ok) return fout(team);
    const sub = await request(cfg, 'GET', `/orgs/${org}/teams/${encodeURIComponent(slug)}/teams?per_page=100`);
    if (!sub.ok) return fout(sub);
    const teams = [team.json].concat(Array.isArray(sub.json) ? sub.json : [])
      .filter((t) => t && t.slug)
      .map((t, i) => ({ slug: String(t.slug), name: String(t.name || t.slug), parent: i === 0, confirm: BEVESTIG.test(t.name || '') || BEVESTIG.test(t.slug) }));
    for (const t of teams) {
      const r = await request(cfg, 'GET', `/orgs/${org}/teams/${encodeURIComponent(t.slug)}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`, null, { accept: 'application/vnd.github.v3.repository+json' });
      if (r.status === 404) { t.access = 'none'; continue; }
      if (!r.ok) return fout(r);
      const p = (r.json && r.json.permissions) || {};
      t.access = p.admin || p.maintain || p.push ? 'write' : p.pull || p.triage ? 'read' : 'none';
    }
    return { ok: true, teams };
  }

  // De leden van een team in de organisatie die eigenaar is van het data-repo,
  // als GitHub-logins in kleine letters. Het token heeft daarvoor het
  // organisatierecht "Members: Read-only" nodig; zonder dat recht antwoordt
  // GitHub 403 (no-permission), bij een onbekend of geheim team 404 (no-team).
  async function listTeamMembers(slug, config) {
    const cfg = config || getConfig();
    if (!cfg) return { ok: false, error: 'not-configured' };
    // Wie er achter het token zit, rechtstreeks bij GitHub nagevraagd: niet
    // de login die in deze browser bewaard staat (die is aan te passen).
    const user = await request(cfg, 'GET', '/user');
    if (!user.ok || !user.json || !user.json.login) return { ok: false, error: errorFor(user.status), status: user.status };
    const me = String(user.json.login).toLowerCase();
    const logins = [];
    for (let page = 1; page <= 10; page++) {
      const r = await request(cfg, 'GET', `/orgs/${encodeURIComponent(cfg.owner)}/teams/${encodeURIComponent(slug)}/members?per_page=100&page=${page}`);
      if (!r.ok) {
        const error = r.status === 403 ? 'no-permission' : r.status === 404 ? 'no-team' : errorFor(r.status);
        return { ok: false, error, status: r.status };
      }
      const lijst = Array.isArray(r.json) ? r.json : [];
      lijst.forEach((u) => { if (u && u.login) logins.push(String(u.login).toLowerCase()); });
      if (lijst.length < 100) break;
      if (page === 10) return { ok: false, error: 'too-many' };
    }
    return { ok: true, logins, me };
  }

  // Bevestigt dat het token werkt én bij het databestand kan. Geeft de
  // ingelogde gebruikersnaam terug — ook de bron voor "wie ben ik", i.p.v.
  // een vrij-tekst naamveld — en doet dat ook als het repo onbereikbaar
  // blijkt: het token zelf is dan immers wel geldig.
  async function testConnection(config) {
    const cfg = config || getConfig();
    if (!cfg) return { ok: false, error: 'not-configured' };
    const user = await request(cfg, 'GET', '/user');
    if (!user.ok) return { ok: false, error: errorFor(user.status), status: user.status, detail: user.json && user.json.message };
    const wie = { username: user.json.login, name: user.json.name || user.json.login };
    const bestand = await request(cfg, 'GET', `${contentsPath(cfg)}?ref=${encodeURIComponent(cfg.branch)}`);
    if (bestand.status === 404) return { ok: false, error: await diagnoseNotFound(cfg), ...wie };
    if (!bestand.ok) return { ok: false, error: errorFor(bestand.status), status: bestand.status, detail: bestand.json && bestand.json.message, ...wie };
    return { ok: true, ...wie };
  }

  // Wat de ingelogde persoon mag op het data-repo, volgens GitHub. Beheerder =
  // beheerrechten (admin) op het repo; daarmee mag je de bordinstellingen
  // wijzigen (idee 112).
  async function repoPermissions(config) {
    const cfg = config || getConfig();
    if (!cfg) return { ok: false, error: 'not-configured' };
    const r = await request(cfg, 'GET', `/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`);
    if (!r.ok) return { ok: false, error: errorFor(r.status), status: r.status };
    const p = (r.json && r.json.permissions) || {};
    // full_name: het adres zoals GitHub het nu kent (na hernoemen of verhuizen).
    const fullName = r.json && typeof r.json.full_name === 'string' ? r.json.full_name : '';
    // 'Organization' of 'User': een collega kan met een eigen sleutel alleen
    // bij een repo in een organisatie (idee 119: de checklist waarschuwt).
    const ownerType = r.json && r.json.owner && typeof r.json.owner.type === 'string' ? r.json.owner.type : '';
    return { ok: true, admin: !!p.admin, fullName, ownerType };
  }

  // Haalt de huidige data/obeya.json op uit het data-repo. Geeft naast de
  // dataset ook de sha terug — nodig om straks conflictbewust (i.p.v.
  // "laatste export wint") terug te kunnen schrijven. Altijd vers: anders
  // geeft de browser tot een minuut lang de vorige versie (vanzelf ophalen,
  // idee 124, en Ophalen vlak nadat een collega deelde).
  async function loadRemoteDataset(config) {
    const cfg = config || getConfig();
    if (!cfg) return { ok: false, error: 'not-configured' };
    const { ok, status, json } = await request(cfg, 'GET', `${contentsPath(cfg)}?ref=${encodeURIComponent(cfg.branch)}`, null, { cache: 'no-cache' });
    if (status === 404) return { ok: false, error: await diagnoseNotFound(cfg), status };
    if (!ok) return { ok: false, error: errorFor(status), status, detail: json && json.message };
    if (!json || json.encoding !== 'base64' || typeof json.content !== 'string') {
      return { ok: false, error: 'unexpected-format' };
    }
    let dataset;
    try {
      dataset = JSON.parse(base64ToUtf8(json.content));
    } catch (err) {
      return { ok: false, error: 'invalid-json' };
    }
    return { ok: true, dataset, sha: json.sha };
  }

  // Stukken (idee 54): de Markdown-bestanden in de map stukken/ van het
  // data-repo, naast de teamdata. Alleen lezen; schrijven gaat via git. Geen
  // map is geen fout: dan zijn er (nog) geen stukken.
  const DOCS_DIR = 'stukken';
  // Afbeeldingen bij de stukken: alleen in stukken/afbeeldingen/, alleen deze
  // soorten. Ze komen als data-URL mee, zodat de app ze als <img> toont (een
  // SVG in een <img> voert geen scripts uit en laadt niets van buiten).
  const IMAGES_DIR = 'afbeeldingen';
  const IMAGE_TYPES = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };

  async function loadRemoteDocuments(config) {
    const cfg = config || getConfig();
    if (!cfg) return { ok: false, error: 'not-configured' };
    const ref = `?ref=${encodeURIComponent(cfg.branch)}`;
    const lijst = await request(cfg, 'GET', `${repoPath(cfg)}/contents/${DOCS_DIR}${ref}`);
    if (lijst.status === 404) return { ok: true, docs: [], images: [] };
    if (!lijst.ok || !Array.isArray(lijst.json)) return { ok: false, error: lijst.ok ? 'unexpected-format' : errorFor(lijst.status), status: lijst.status };
    const bestanden = lijst.json.filter((f) => f && f.type === 'file' && /\.md$/i.test(f.name) && f.name.toLowerCase() !== 'readme.md');
    const docs = [];
    for (const f of bestanden) {
      const res = await request(cfg, 'GET', `${repoPath(cfg)}/contents/${f.path.split('/').map(encodeURIComponent).join('/')}${ref}`);
      if (!res.ok || !res.json || res.json.encoding !== 'base64') return { ok: false, error: res.ok ? 'unexpected-format' : errorFor(res.status), status: res.status };
      docs.push({ path: f.path, sha: res.json.sha || f.sha, text: base64ToUtf8(res.json.content) });
    }
    const images = [];
    if (lijst.json.some((f) => f && f.type === 'dir' && f.name === IMAGES_DIR)) {
      const map = await request(cfg, 'GET', `${repoPath(cfg)}/contents/${DOCS_DIR}/${IMAGES_DIR}${ref}`);
      for (const f of (map.ok && Array.isArray(map.json) ? map.json : [])) {
        const soort = f && f.type === 'file' && IMAGE_TYPES[(String(f.name).split('.').pop() || '').toLowerCase()];
        if (!soort) continue;
        const res = await request(cfg, 'GET', `${repoPath(cfg)}/contents/${f.path.split('/').map(encodeURIComponent).join('/')}${ref}`);
        // Een afbeelding die niet lukt, of boven 1 MB (dan geeft GitHub geen
        // inhoud mee), slaan we over: het stuk zegt dan "Afbeelding ontbreekt",
        // en de teksten van alle stukken komen gewoon binnen.
        if (!res.ok || !res.json || res.json.encoding !== 'base64' || !res.json.content) continue;
        images.push({ path: f.path, sha: res.json.sha || f.sha, dataUrl: `data:${soort};base64,${String(res.json.content).replace(/\s+/g, '')}` });
      }
    }
    return { ok: true, docs, images };
  }

  // Committeert dataset naar het data-repo. `sha` moet de sha zijn van de
  // laatst opgehaalde versie (of null voor een eerste commit van een nog
  // niet bestaand bestand) — GitHub wijst de commit af (conflict) als er
  // ondertussen door iemand anders is opgeslagen, i.p.v. dat stil te
  // overschrijven.
  async function saveRemoteDataset(config, dataset, sha, message) {
    const cfg = config || getConfig();
    if (!cfg) return { ok: false, error: 'not-configured' };
    const content = utf8ToBase64(JSON.stringify(dataset, null, 2));
    const body = {
      message: message || 'Wijziging via Obeya-bord',
      content,
      branch: cfg.branch,
    };
    if (sha) body.sha = sha;
    const { ok, status, json } = await request(cfg, 'PUT', contentsPath(cfg), body);
    if (!ok) {
      if (status === 409 || status === 422) return { ok: false, error: 'conflict', status, detail: json && json.message };
      if (status === 404) return { ok: false, error: await diagnoseNotFound(cfg), status };
      return { ok: false, error: errorFor(status), status, detail: json && json.message };
    }
    return { ok: true, sha: json.content && json.content.sha, commitUrl: json.commit && json.commit.html_url };
  }

  // --- de inbox: issues met het label "inbox" in het data-repo ----------------
  // Een token zonder rechten op Issues krijgt 403 of 404; dat wordt
  // 'issues-forbidden', met een eigen uitleg (zie ui-helpers gitErrorMessage).
  function issueError(status) {
    return status === 403 || status === 404 ? 'issues-forbidden' : errorFor(status);
  }

  async function listInboxIssues(config) {
    const cfg = config || getConfig();
    if (!cfg) return { ok: false, error: 'not-configured' };
    const res = await request(cfg, 'GET', `${repoPath(cfg)}/issues?labels=inbox&state=open&per_page=100`);
    if (!res.ok || !Array.isArray(res.json)) return { ok: false, error: issueError(res.status), status: res.status };
    return { ok: true, issues: res.json };
  }

  // Feedback (idee 100): open issues met het label "feedback", één pagina.
  async function listFeedbackIssues(config) {
    const cfg = config || getConfig();
    if (!cfg) return { ok: false, error: 'not-configured' };
    const res = await request(cfg, 'GET', `${repoPath(cfg)}/issues?labels=feedback&state=open&per_page=100`);
    if (!res.ok || !Array.isArray(res.json)) return { ok: false, error: issueError(res.status), status: res.status };
    return { ok: true, issues: res.json };
  }

  async function createIssue(config, issue) {
    const cfg = config || getConfig();
    if (!cfg) return { ok: false, error: 'not-configured' };
    const res = await request(cfg, 'POST', `${repoPath(cfg)}/issues`, issue);
    return res.ok ? { ok: true, issue: res.json } : { ok: false, error: issueError(res.status), status: res.status };
  }

  async function commentIssue(config, number, body) {
    const cfg = config || getConfig();
    if (!cfg) return { ok: false, error: 'not-configured' };
    const res = await request(cfg, 'POST', `${repoPath(cfg)}/issues/${Number(number)}/comments`, { body });
    return res.ok ? { ok: true } : { ok: false, error: issueError(res.status), status: res.status };
  }

  async function getIssue(config, number) {
    const cfg = config || getConfig();
    if (!cfg) return { ok: false, error: 'not-configured' };
    const res = await request(cfg, 'GET', `${repoPath(cfg)}/issues/${Number(number)}`);
    return res.ok && res.json ? { ok: true, issue: res.json } : { ok: false, error: issueError(res.status), status: res.status };
  }

  // patch: { state, state_reason, body, labels }
  async function updateIssue(config, number, patch) {
    const cfg = config || getConfig();
    if (!cfg) return { ok: false, error: 'not-configured' };
    const res = await request(cfg, 'PATCH', `${repoPath(cfg)}/issues/${Number(number)}`, patch);
    return res.ok ? { ok: true, issue: res.json } : { ok: false, error: issueError(res.status), status: res.status };
  }

  return {
    listInboxIssues,
    listFeedbackIssues,
    getIssue,
    createIssue,
    commentIssue,
    updateIssue,
    getConfig,
    getSettings,
    getToken,
    isTokenRemembered,
    getIdentity,
    setIdentity,
    setConfig,
    clearConfig,
    isConfigured,
    listOrgTeams,
    findConfirmTeam,
    teamsRepoAccess,
    listTeamMembers,
    repoPermissions,
    testConnection,
    loadRemoteDataset,
    loadRemoteDocuments,
    saveRemoteDataset,
  };
})();
