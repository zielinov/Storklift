// Storklift — łącznik dla Claude (i innych czatów z AI obsługujących MCP).
// Funkcja na serwerze Supabase (Edge Function „storklift-mcp”). Daje czatowi TYLKO ODCZYT treningów
// zalogowanego użytkownika. Logowanie: OAuth 2.1 z PKCE; okno logowania to strona claude.html na GitHub Pages
// (ten sam kod z maila co w aplikacji). Tokeny trzymamy tylko jako skróty SHA-256 (tabele mcp_*).
//
// Adres łącznika do wklejenia w Claude:  https://hzeyvcnbxsrrxcvbsmlb.supabase.co/functions/v1/storklift-mcp/mcp
//
// Wdrożenie: plik engine.js obok to src/engine.js z dopisanym eksportem (generuje tools/build.py).
// Funkcja musi mieć wyłączone sprawdzanie JWT Supabase (verify_jwt = false): sama sprawdza swoje tokeny.
import { createClient } from "jsr:@supabase/supabase-js@2";
import Engine from "./engine.js";

const E: any = Engine;
const F = (v: any, d = 1) => E.fmt(v, d);
const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SB_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const BASE = `${SB_URL}/functions/v1/storklift-mcp`;
const CONNECT_PAGE = "https://zielinov.github.io/Storklift/claude.html";
const ACCESS_TTL = 3600;                 // token dostępu: 1 godzina (Claude sam go odświeża)
const REFRESH_TTL = 180 * 24 * 3600;     // token odświeżania: 180 dni
const PROTOCOLS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const db = createClient(SB_URL, SB_SERVICE, { auth: { persistSession: false } });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type, mcp-protocol-version, mcp-session-id, last-event-id",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
};
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS, ...extra } });
const text = (body: string, status = 200) => new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8", ...CORS } });

// ---------- pomocnicze: losowe tokeny i skróty ----------
const b64url = (u8: Uint8Array) => btoa(String.fromCharCode(...u8)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const rand = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));
async function sha256(s: string): Promise<Uint8Array> { return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))); }
const hashHex = async (s: string) => [...await sha256(s)].map((b) => b.toString(16).padStart(2, "0")).join("");
const inSec = (s: number) => new Date(Date.now() + s * 1000).toISOString();
const okRedirect = (u: string) => { try { const x = new URL(u); return x.protocol === "https:" || (x.protocol === "http:" && (x.hostname === "localhost" || x.hostname === "127.0.0.1")); } catch { return false; } };

// ---------- metadane OAuth ----------
const resourceMeta = () => ({
  resource: `${BASE}/mcp`, authorization_servers: [BASE], scopes_supported: ["read"], bearer_methods_supported: ["header"],
  resource_name: "Storklift", resource_documentation: "https://zielinov.github.io/Storklift/",
});
const authMeta = () => ({
  issuer: BASE,
  authorization_endpoint: `${BASE}/authorize`,
  token_endpoint: `${BASE}/token`,
  registration_endpoint: `${BASE}/register`,
  response_types_supported: ["code"],
  grant_types_supported: ["authorization_code", "refresh_token"],
  code_challenge_methods_supported: ["S256"],
  token_endpoint_auth_methods_supported: ["none"],
  scopes_supported: ["read"],
  subject_types_supported: ["public"],
  service_documentation: "https://zielinov.github.io/Storklift/",
});
const unauthorized = (msg = "Zaloguj się kontem Storklift.") => json({ jsonrpc: "2.0", error: { code: -32001, message: msg }, id: null }, 401, {
  "WWW-Authenticate": `Bearer resource_metadata="${BASE}/.well-known/oauth-protected-resource", scope="read"`,
});

async function readBody(req: Request): Promise<Record<string, any>> {
  const ct = req.headers.get("content-type") || "";
  try {
    if (ct.includes("application/json")) return await req.json();
    const t = await req.text();
    return Object.fromEntries(new URLSearchParams(t));
  } catch { return {}; }
}

// ---------- rejestracja klienta (Claude rejestruje się sam) ----------
async function register(req: Request) {
  const b = await readBody(req);
  const uris: string[] = Array.isArray(b.redirect_uris) ? b.redirect_uris.map(String) : [];
  if (!uris.length || uris.length > 10 || !uris.every(okRedirect)) return json({ error: "invalid_redirect_uri", error_description: "redirect_uris: https albo localhost" }, 400);
  const client_id = "c_" + rand(18);
  const client_name = String(b.client_name || "Klient MCP").slice(0, 80);
  const { error } = await db.from("mcp_clients").insert({ client_id, client_name, redirect_uris: uris });
  if (error) return json({ error: "server_error" }, 500);
  return json({
    client_id, client_name, redirect_uris: uris, client_id_issued_at: Math.floor(Date.now() / 1000),
    token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"], response_types: ["code"],
  }, 201);
}

// ---------- autoryzacja: przekierowanie na stronę logowania Storklift ----------
async function authorize(url: URL) {
  const p = url.searchParams;
  const client_id = p.get("client_id") || "", redirect_uri = p.get("redirect_uri") || "";
  const { data: cl } = await db.from("mcp_clients").select("client_id, client_name, redirect_uris").eq("client_id", client_id).maybeSingle();
  if (!cl) return text("Nieznany klient. Dodaj łącznik Storklift w Claude jeszcze raz.", 400);
  if (!cl.redirect_uris.includes(redirect_uri)) return text("Nieprawidłowy adres powrotu (redirect_uri).", 400);
  const back = (err: string) => { const u = new URL(redirect_uri); u.searchParams.set("error", err); if (p.get("state")) u.searchParams.set("state", p.get("state")!); return Response.redirect(u.toString(), 302); };
  if (p.get("response_type") !== "code") return back("unsupported_response_type");
  if (!p.get("code_challenge") || (p.get("code_challenge_method") || "plain") !== "S256") return back("invalid_request");
  const id = rand(24);
  await db.from("mcp_requests").delete().lt("expires_at", new Date().toISOString());
  const { error } = await db.from("mcp_requests").insert({
    id, client_id, redirect_uri, code_challenge: p.get("code_challenge"), state: p.get("state"), scope: p.get("scope") || "read", expires_at: inSec(900),
  });
  if (error) return back("server_error");
  return Response.redirect(`${CONNECT_PAGE}?r=${encodeURIComponent(id)}&app=${encodeURIComponent(cl.client_name || "Claude")}`, 302);
}

// ---------- zgoda ze strony claude.html: sesja Supabase użytkownika → kod autoryzacji ----------
async function approve(req: Request) {
  const b = await readBody(req);
  const { data: rq } = await db.from("mcp_requests").select("*").eq("id", String(b.r || "")).maybeSingle();
  if (!rq || new Date(rq.expires_at) < new Date()) return json({ error: "Prośba o połączenie wygasła. Zacznij łączenie w Claude jeszcze raz." }, 400);
  const u = new URL(rq.redirect_uri);
  if (rq.state) u.searchParams.set("state", rq.state);
  if (b.deny) {
    await db.from("mcp_requests").delete().eq("id", rq.id);
    u.searchParams.set("error", "access_denied");
    return json({ redirect: u.toString() });
  }
  const { data: who, error: uerr } = await db.auth.getUser(String(b.access_token || ""));
  if (uerr || !who?.user) return json({ error: "Sesja wygasła. Zaloguj się jeszcze raz." }, 401);
  const code = rand(32);
  await db.from("mcp_requests").delete().eq("id", rq.id);
  const { error } = await db.from("mcp_codes").insert({
    code_hash: await hashHex(code), client_id: rq.client_id, user_id: who.user.id, redirect_uri: rq.redirect_uri,
    code_challenge: rq.code_challenge, scope: rq.scope, expires_at: inSec(300),
  });
  if (error) return json({ error: "Błąd serwera. Spróbuj jeszcze raz." }, 500);
  u.searchParams.set("code", code);
  return json({ redirect: u.toString() });
}

// ---------- wymiana kodu / odświeżenie na tokeny ----------
async function issue(client_id: string, user_id: string, scope: string) {
  const access = rand(32), refresh = rand(32);
  await db.from("mcp_tokens").delete().lt("expires_at", new Date().toISOString());
  const { error } = await db.from("mcp_tokens").insert([
    { token_hash: await hashHex(access), kind: "access", client_id, user_id, scope, expires_at: inSec(ACCESS_TTL) },
    { token_hash: await hashHex(refresh), kind: "refresh", client_id, user_id, scope, expires_at: inSec(REFRESH_TTL) },
  ]);
  if (error) return json({ error: "server_error" }, 500);
  return json({ access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL, refresh_token: refresh, scope: scope || "read" });
}
async function token(req: Request) {
  const b = await readBody(req);
  const bad = (e: string, d = "") => json({ error: e, ...(d ? { error_description: d } : {}) }, 400);
  if (b.grant_type === "authorization_code") {
    const h = await hashHex(String(b.code || ""));
    const { data: c } = await db.from("mcp_codes").select("*").eq("code_hash", h).maybeSingle();
    if (!c) return bad("invalid_grant", "kod nieważny");
    await db.from("mcp_codes").delete().eq("code_hash", h); // kod jednorazowy
    if (new Date(c.expires_at) < new Date()) return bad("invalid_grant", "kod wygasł");
    if (b.client_id && b.client_id !== c.client_id) return bad("invalid_grant", "inny klient");
    if (b.redirect_uri && b.redirect_uri !== c.redirect_uri) return bad("invalid_grant", "inny adres powrotu");
    if (!b.code_verifier || b64url(await sha256(String(b.code_verifier))) !== c.code_challenge) return bad("invalid_grant", "PKCE");
    return issue(c.client_id, c.user_id, c.scope);
  }
  if (b.grant_type === "refresh_token") {
    const h = await hashHex(String(b.refresh_token || ""));
    const { data: t } = await db.from("mcp_tokens").select("*").eq("token_hash", h).eq("kind", "refresh").maybeSingle();
    if (!t || new Date(t.expires_at) < new Date()) return bad("invalid_grant", "token odświeżania nieważny");
    if (b.client_id && b.client_id !== t.client_id) return bad("invalid_grant", "inny klient");
    await db.from("mcp_tokens").delete().eq("token_hash", h); // rotacja
    return issue(t.client_id, t.user_id, t.scope);
  }
  return bad("unsupported_grant_type");
}

async function userFromBearer(req: Request): Promise<string | null> {
  const m = (req.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  const h = await hashHex(m[1].trim());
  const { data: t } = await db.from("mcp_tokens").select("user_id, expires_at").eq("token_hash", h).eq("kind", "access").maybeSingle();
  if (!t || new Date(t.expires_at) < new Date()) return null;
  db.from("mcp_tokens").update({ last_used_at: new Date().toISOString() }).eq("token_hash", h).then(() => {}, () => {});
  return t.user_id;
}

// =====================================================================================
// Dane treningowe → tekst dla czatu
// =====================================================================================
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });
const fd = (iso?: string | null) => iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "—";
const cell = (t: unknown) => String(t ?? "").replace(/\|/g, "/").replace(/\n/g, " ");
const isoOk = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

async function loadState(uid: string) {
  const { data } = await db.from("user_state").select("data, updated_at").eq("user_id", uid).maybeSingle();
  if (!data || !data.data) return null;
  const S = E.normalize(structuredClone(data.data));
  return { S, updated: data.updated_at as string };
}

function helpers(S: any) {
  const exName = (id: string) => (S.exercises[id] && S.exercises[id].name) || id;
  const planName = (id: string) => (S.plans.find((p: any) => p.id === id) || {}).name || "Trening";
  const freeRpe = (e: any) => e.type === "kg" && e.value == null && !!e.rpe;
  const intensity = (e: any) => {
    const v = e.value; let t = "";
    if (freeRpe(e)) return `@ RPE ${F(e.rpe)}`;
    if (e.type === "rpe") t = `@ RPE ${F(v)}`;
    else if (e.type === "pct_e1rm") t = `${F(v)}% e1RM${e.refEx ? " (" + exName(e.refEx) + ")" : ""}`;
    else if (e.type === "pct_max") t = `${F(v)}% TM${e.refEx ? " (" + exName(e.refEx) + ")" : ""}`;
    else if (e.type === "pct_top") t = `−${F(v)}% z top seta`;
    else t = v != null ? (v === 0 ? "masa ciała" : `${F(v, 2)} kg`) : "";
    if (e.type !== "rpe" && e.rpe) t += `${t ? " · " : ""}RPE ${F(e.rpe)}`;
    return t;
  };
  const planText = (e: any) => `${e.sets || "?"} × ${e.reps || "?"}${intensity(e) ? " " + intensity(e) : ""}`;
  const setsText = (L: any) => !L || !Array.isArray(L.sets) || L.sets.length < 2 ? "" :
    L.sets.map((x: any) => `${x.kg != null ? F(x.kg, 2) : "?"}×${x.reps ?? "?"}${x.rpe != null ? " @" + F(x.rpe) : ""}`).join(", ");
  const logText = (e: any) => {
    const L = e.log; if (!L) return e.omit ? `pominięte${e.omit.note ? " (" + e.omit.note + ")" : ""}` : "—";
    const kg = L.kgText || (L.kg != null && L.kg > 0 ? `${F(L.kg, 2)} kg` : "masa ciała");
    return `${kg} × ${L.reps ?? e.reps ?? "?"}${L.rpe != null ? " @ RPE " + F(L.rpe) : " (bez RPE)"}${e.skip ? " · nie liczy się do e1RM" : ""}`;
  };
  const days = () => {
    const out: any[] = [];
    for (const b of S.blocks) b.weeks.forEach((w: any, wi: number) => w.days.forEach((d: any, di: number) => {
      const logged = d.entries.filter((e: any) => e.log);
      const date = logged.map((e: any) => e.log.at).filter(Boolean).sort().pop() || d.date || null;
      // zamknięte: wszystkie ćwiczenia z wynikiem albo pominięte, dzień pominięty (d.omit) albo blok zakończony (b.closed)
      const done = !!b.closed || !!d.omit || (d.entries.length > 0 && d.entries.every((e: any) => e.log || e.omit));
      out.push({ b, w, wi, d, di, date, done, any: logged.length > 0 });
    }));
    return out.sort((x, y) => (x.date || "").localeCompare(y.date || ""));
  };
  const bestSingle = (exId: string) => {
    let best: any = null;
    for (const x of days()) for (const e of x.d.entries) {
      if (e.exId !== exId || !e.log) continue;
      const cands = [{ kg: Number(e.log.kg), reps: e.log.reps != null ? Number(e.log.reps) : E.targetReps(e) }, ...(Array.isArray(e.log.sets) ? e.log.sets.map((s: any) => ({ kg: Number(s.kg), reps: Number(s.reps) })) : [])];
      for (const c of cands) if (c.kg > 0 && c.reps === 1 && (!best || c.kg > best.kg)) best = { kg: c.kg, at: e.log.at || x.date };
    }
    return best;
  };
  const dayMs = (d: any) => (d && d.wk && Number(d.wk.ms) > 0 ? Number(d.wk.ms) : 0);
  const fmtMin = (ms: number) => { const m = Math.max(1, Math.round(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? " " + (m % 60) + " min" : ""}` : `${m} min`; };
  const dayHeader = (x: any) => `${planName(x.b.planId)} · ${x.b.name}${x.b.closed ? " (blok zakończony)" : ""} · tydzień ${x.wi + 1} · ${x.d.name}${dayMs(x.d) ? ` · czas treningu ${fmtMin(dayMs(x.d))}` : ""}${x.d.omit ? ` · DZIEŃ POMINIĘTY${x.d.omit.note ? " (" + x.d.omit.note + ")" : ""}` : ""}`;
  const dayTable = (x: any, withSug: boolean) => {
    const o = [`| Ćwiczenie | Plan | ${withSug ? "Sugestia aplikacji | " : ""}Wykonanie | Notatka |`, `|---|---|${withSug ? "---|" : ""}---|---|`];
    for (const e of x.d.entries) {
      let sg = "—";
      if (withSug && !e.log && !e.omit && !x.d.omit && !x.b.closed) { try { const s = E.suggest(S, { b: x.b, wi: x.wi, d: x.d, di: x.di, e }); if (s && s.kg > 0) sg = `${F(s.kg, 2)} kg${s.lo != null && s.lo !== s.hi ? ` (${F(s.lo, 2)}–${F(s.hi, 2)})` : ""}`; } catch { /* brak sugestii */ } }
      const note = [e.note ? "plan: " + e.note : "", setsText(e.log) ? "serie: " + setsText(e.log) : "", e.log && e.log.note ? e.log.note : ""].filter(Boolean).join(" / ");
      o.push(`| ${cell(exName(e.exId))} | ${cell(planText(e))} | ${withSug ? cell(sg) + " | " : ""}${cell(logText(e))} | ${cell(note)} |`);
    }
    return o.join("\n");
  };
  return { exName, planName, intensity, planText, setsText, logText, days, bestSingle, dayHeader, dayTable, dayMs, fmtMin };
}

function e1rmLine(S: any, h: any, x: any) {
  const a = E.analyze(S, x.id), cur = E.currentE1rm(S, x.id), pr = h.bestSingle(x.id);
  const ago = E.analyze(S, x.id, { before: E.addDays(today(), -28) }).current;
  const ch = a.current && ago ? a.current.value - ago.value : null;
  return `| ${cell(x.name)} | ${cur ? F(cur.value) + " kg" + (cur.manual ? " (ręczny)" : "") : "—"} | ${ch != null ? (ch >= 0 ? "+" : "−") + F(Math.abs(ch)) + " kg" : "—"} | ${a.best ? `${F(a.best.value)} kg (${fd(a.best.date)})` : "—"} | ${pr ? `${F(pr.kg, 2)} kg (${fd(pr.at)})` : "—"} |`;
}

function toolSummary(S: any, updated: string) {
  const h = helpers(S), st = S.settings || {}, t = today();
  const o: string[] = [`# Storklift — podsumowanie (${fd(t)})`, ``];
  o.push(`Dane zapisane na koncie: ${fd(updated.slice(0, 10))} ${updated.slice(11, 16)} UTC. Tylko odczyt.`, ``);
  if (st.name) o.push(`- Imię: ${st.name}`);
  if (st.goal) o.push(`- Cel (opis): ${st.goal}`);
  if (st.goalEx && st.goalKg) o.push(`- Cel liczbowy: ${h.exName(st.goalEx)} ${F(st.goalKg, 2)} kg (e1RM)${st.goalDate ? " do " + fd(st.goalDate) : ""}`);
  const body = Array.isArray(st.body) ? st.body.slice().sort((a: any, b: any) => a.d.localeCompare(b.d)) : [];
  if (body.length) o.push(`- Masa ciała: ${F(body[body.length - 1].kg, 1)} kg (${fd(body[body.length - 1].d)}); wcześniejsze: ${body.slice(-6, -1).reverse().map((x: any) => `${F(x.kg, 1)} (${fd(x.d)})`).join(", ") || "—"}`);
  o.push(`- Ustawienia liczenia: e1RM ze średniej ${st.sessions || 2} ostatnich wiarygodnych sesji (RPE ≥ ${F(st.minRpe || 6)}, do ${st.maxReps || 10} powt.), zaokrąglanie w dół do ${F(st.step || 2.5, 2)} kg, tabela RPE Tuchscherera.`, ``);
  const comps = Object.entries(S.exercises).map(([id, x]: any) => ({ id, ...x })).filter((x: any) => x.comp && !x.bw);
  if (comps.length) {
    o.push(`## Boje startowe`, ``, `| Bój | Bieżący e1RM | Zmiana 4 tyg. | Najlepszy e1RM sesji | Rekord (single) |`, `|---|---|---|---|---|`);
    for (const x of comps) o.push(e1rmLine(S, h, x));
    o.push(``);
  }
  const ds = h.days();
  const lastAny = ds.filter((x: any) => x.any).pop();
  const next = ds.find((x: any) => !x.done && x.d.entries.length && (!lastAny || (x.date || "") >= (lastAny.date || "")) && x !== lastAny) || (lastAny && !lastAny.done ? lastAny : null);
  if (next) o.push(`## Najbliższy trening`, ``, `**${h.dayHeader(next)}** · data w planie ${fd(next.d.date)}`, ``, h.dayTable(next, true), ``);
  const recent = ds.filter((x: any) => x.any || x.d.omit).slice(-5).reverse();
  if (recent.length) {
    o.push(`## Ostatnie treningi`, ``);
    for (const x of recent) o.push(`- ${fd(x.date)} · ${h.dayHeader(x)} · ${x.d.entries.filter((e: any) => e.log).length}/${x.d.entries.length} ćwiczeń z wynikiem${x.d.entries.some((e: any) => !e.log && e.omit) ? `, pominięte: ${x.d.entries.filter((e: any) => !e.log && e.omit).length}` : ""}`);
    o.push(``);
  }
  const timed = ds.filter((x: any) => h.dayMs(x.d)).slice(-10);
  if (timed.length) o.push(`Średni czas treningu (${timed.length} ostatnich zmierzonych): ${h.fmtMin(timed.reduce((a: number, x: any) => a + h.dayMs(x.d), 0) / timed.length)}.`, ``);
  const counts = new Map<string, number>();
  for (const x of ds) for (const e of x.d.entries) if (e.log) counts.set(e.exId, (counts.get(e.exId) || 0) + 1);
  if (counts.size) o.push(`## Ćwiczenia z wynikami (liczba zapisów)`, ``, [...counts].sort((a, b) => b[1] - a[1]).map(([id, n]) => `${h.exName(id)} (${n})`).join(", "), ``);
  o.push(`Szczegóły: narzędzia „treningi” (zakres dat), „plan” (tydzień planu z sugestiami) i „cwiczenie” (historia i e1RM jednego ćwiczenia).`);
  return o.join("\n");
}

function toolWorkouts(S: any, args: any) {
  const h = helpers(S), t = today();
  const to = isoOk(args.do) ? args.do : t;
  const from = isoOk(args.od) ? args.od : E.addDays(to, -28);
  const list = h.days().filter((x: any) => x.any && x.date && x.date >= from && x.date <= to);
  const o = [`# Treningi z wynikami: ${fd(from)} – ${fd(to)} (${list.length})`, ``,
    `Wykonanie = ciężar × powtórzenia @ RPE ostatniej serii; „serie:” = wszystkie zapisane serie.`, ``];
  if (!list.length) o.push("Brak zapisanych treningów w tym okresie.");
  for (const x of list) o.push(`## ${fd(x.date)} · ${h.dayHeader(x)}`, ``, h.dayTable(x, false), ``);
  let s = o.join("\n");
  if (s.length > 80000) s = s.slice(0, 80000) + "\n\n…(ucięte: wybierz krótszy zakres dat)";
  return s;
}

function toolPlan(S: any, args: any) {
  const h = helpers(S);
  let b: any = null, wi = -1;
  if (args.blok) {
    const q = String(args.blok).toLowerCase();
    b = S.blocks.find((x: any) => x.name.toLowerCase() === q) || S.blocks.find((x: any) => x.name.toLowerCase().includes(q));
    if (!b) return `Nie znalazłem bloku „${args.blok}”. Bloki: ${S.blocks.map((x: any) => `${x.name} (${h.planName(x.planId)})`).join(", ")}.`;
  }
  if (!b) {
    const ds = h.days();
    const lastAny = ds.filter((x: any) => x.any).pop();
    const next = ds.find((x: any) => !x.done && x.d.entries.length && (!lastAny || (x.date || "") >= (lastAny.date || "")));
    const ref = next || lastAny || ds[ds.length - 1];
    if (!ref) return "Brak planu.";
    b = ref.b; wi = ref.wi;
  }
  if (args.tydzien) wi = Math.max(0, Math.min(b.weeks.length - 1, Number(args.tydzien) - 1));
  if (wi < 0) { wi = b.weeks.findIndex((w: any) => w.days.some((d: any) => d.entries.some((e: any) => !e.log))); if (wi < 0) wi = b.weeks.length - 1; }
  const w = b.weeks[wi];
  const o = [`# ${h.planName(b.planId)} · ${b.name} · tydzień ${wi + 1} z ${b.weeks.length}${b.closed ? ` (blok zakończony ${fd(b.closed.at)}${b.closed.note ? ": " + b.closed.note : ""})` : ""}`, ``,
    `Sugestia = ciężar wyliczony przez aplikację (z e1RM dla serii na RPE, z TM dla %), zaokrąglony w dół.`, ``];
  w.days.forEach((d: any, di: number) => o.push(`## ${d.name} · ${fd(d.date)}${h.dayMs(d) ? ` · czas ${h.fmtMin(h.dayMs(d))}` : ""}${d.omit ? ` · pominięty${d.omit.note ? " (" + d.omit.note + ")" : ""}` : d.entries.length && d.entries.every((e: any) => e.log || e.omit) ? " · zrobiony" : ""}`, ``, h.dayTable({ b, w, wi, d, di }, true), ``));
  o.push(`Inne bloki: ${S.blocks.filter((x: any) => x !== b).map((x: any) => `${x.name} (${h.planName(x.planId)}, ${x.weeks.length} tyg.)`).join(", ") || "—"}.`);
  return o.join("\n");
}

function toolExercise(S: any, args: any) {
  const h = helpers(S);
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l");
  const q = norm(String(args.nazwa || "")).trim();
  if (!q) return "Podaj nazwę ćwiczenia (po angielsku, np. Competition Squat).";
  const all = Object.entries(S.exercises).map(([id, x]: any) => ({ id, ...x }));
  const words = q.split(/\s+/);
  const hits = all.filter((x: any) => words.every((w) => norm(x.name).includes(w)));
  const withLogs = (id: string) => h.days().some((x: any) => x.d.entries.some((e: any) => e.exId === id && e.log));
  const ex = hits.find((x: any) => norm(x.name) === q) || hits.find((x: any) => withLogs(x.id)) || hits[0];
  if (!ex) return `Nie znalazłem ćwiczenia „${args.nazwa}”. Ćwiczenia z wynikami: ${all.filter((x: any) => withLogs(x.id)).map((x: any) => x.name).join(", ")}.`;
  const o = [`# ${ex.name}`, ``];
  if (hits.length > 1) o.push(`(Pasują też: ${hits.filter((x: any) => x !== ex).slice(0, 8).map((x: any) => x.name).join(", ")})`, ``);
  if (!ex.bw) {
    o.push(`| Bieżący e1RM | Zmiana 4 tyg. | Najlepszy e1RM sesji | Rekord (single) |`, `|---|---|---|---|`);
    o.push(e1rmLine(S, h, { ...ex, name: "" }).replace(/^\|\s*\|/, "|"), ``);
    const a = E.analyze(S, ex.id);
    if (a.sessions.length) {
      o.push(`## Sesje (e1RM z najlepszej serii)`, ``, `| Data | Dzień | Najlepsza seria | e1RM sesji | Bieżący e1RM po sesji | Uwagi |`, `|---|---|---|---|---|---|`);
      for (const s of a.sessions.slice(-40)) {
        const notes = [s.skipped ? "nie liczy się (słaby dzień)" : "", !s.reliable ? "niewiarygodna (niskie RPE lub dużo powt.)" : "", s.flagged ? `podejrzany skok +${Math.round((s.change || 0) * 100)}%` : ""].filter(Boolean).join(", ");
        o.push(`| ${fd(s.date)} | ${cell(s.blockName + " T" + (s.wi + 1) + " " + s.dayName)} | ${F(s.top.kg, 2)} kg × ${s.top.reps} @ ${F(s.top.rpe)} | ${F(s.value)} kg | ${s.after ? F(s.after.value) + " kg" : "—"} | ${notes} |`);
      }
      o.push(``);
    }
  }
  const logs = h.days().flatMap((x: any) => x.d.entries.filter((e: any) => e.exId === ex.id && e.log).map((e: any) => ({ x, e })));
  if (logs.length) {
    o.push(`## Wszystkie zapisy (${logs.length})`, ``, `| Data | Dzień | Plan | Wykonanie | Serie / notatka |`, `|---|---|---|---|---|`);
    for (const { x, e } of logs.slice(-60)) o.push(`| ${fd(e.log.at || x.date)} | ${cell(x.b.name + " T" + (x.wi + 1) + " " + x.d.name)} | ${cell(h.planText(e))} | ${cell(h.logText(e))} | ${cell([h.setsText(e.log), e.log.note].filter(Boolean).join(" / "))} |`);
  } else o.push("Brak zapisanych wyników tego ćwiczenia.");
  return o.join("\n");
}

const TOOLS = [
  { name: "podsumowanie", title: "Podsumowanie treningów",
    description: "Stan treningowy użytkownika w Storklift: imię i cel, masa ciała, e1RM i rekordy bojów startowych (przysiad, wyciskanie, martwy ciąg) ze zmianą z 4 tygodni, najbliższy trening z sugerowanymi ciężarami, ostatnie treningi i lista ćwiczeń z wynikami. Zacznij od tego narzędzia.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "treningi", title: "Treningi z wynikami",
    description: "Zapisane treningi (plan i wykonanie: ciężar, powtórzenia, RPE, wszystkie serie, notatki) w zakresie dat. Domyślnie ostatnie 28 dni.",
    inputSchema: { type: "object", properties: { od: { type: "string", description: "Data początkowa RRRR-MM-DD" }, do: { type: "string", description: "Data końcowa RRRR-MM-DD (domyślnie dziś)" } }, additionalProperties: false } },
  { name: "plan", title: "Tydzień planu",
    description: "Jeden tydzień planu treningowego z sugerowanymi ciężarami i tym, co już zrobione. Domyślnie tydzień z najbliższym treningiem; można podać nazwę bloku i numer tygodnia.",
    inputSchema: { type: "object", properties: { blok: { type: "string", description: "Nazwa bloku, np. „Blok 2”" }, tydzien: { type: "integer", minimum: 1, description: "Numer tygodnia w bloku" } }, additionalProperties: false } },
  { name: "cwiczenie", title: "Historia ćwiczenia",
    description: "Historia jednego ćwiczenia: bieżący e1RM, zmiana z 4 tygodni, najlepszy e1RM, rekord (single), sesje z e1RM i wszystkie zapisy. Nazwy ćwiczeń są po angielsku (np. Competition Squat, Competition Bench Press, Competition Deadlift).",
    inputSchema: { type: "object", properties: { nazwa: { type: "string", description: "Nazwa ćwiczenia lub jej część" } }, required: ["nazwa"], additionalProperties: false } },
].map((t) => ({ ...t, annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false, title: t.title } }));

const INSTRUCTIONS = "Storklift to dziennik treningu siłowego (trójbój, RPE). Narzędzia tylko czytają dane zalogowanego użytkownika. " +
  "Ćwiczenia i dni mogą być „pominięte” (z powodem), a bloki „zakończone” — to świadome decyzje użytkownika, nie zaległości. " +
  "Zacznij od „podsumowanie”. Pojęcia: e1RM = szacowany maks z tabeli RPE (średnia z ostatnich wiarygodnych sesji), TM = training max do planów na %, Rekord = najcięższy single. " +
  "Odpowiadaj po polsku, chyba że użytkownik pisze inaczej.";

async function mcp(req: Request) {
  if (req.method === "GET") return new Response(null, { status: 405, headers: { Allow: "POST", ...CORS } });
  if (req.method === "DELETE") return new Response(null, { status: 200, headers: CORS });
  const uid = await userFromBearer(req);
  if (!uid) return unauthorized();
  let msg: any;
  try { msg = await req.json(); } catch { return json({ jsonrpc: "2.0", error: { code: -32700, message: "Parse error" }, id: null }, 400); }
  const batch = Array.isArray(msg);
  const out = [];
  for (const m of batch ? msg : [msg]) { const r = await handle(m, uid); if (r) out.push(r); }
  if (!out.length) return new Response(null, { status: 202, headers: CORS });
  return json(batch ? out : out[0]);
}

async function handle(m: any, uid: string) {
  const id = m && m.id;
  if (!m || typeof m.method !== "string") return id !== undefined ? { jsonrpc: "2.0", id, error: { code: -32600, message: "Invalid Request" } } : null;
  if (id === undefined || id === null) return null; // powiadomienia (np. notifications/initialized)
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id, result });
  switch (m.method) {
    case "initialize": {
      const want = m.params && m.params.protocolVersion;
      return ok({ protocolVersion: PROTOCOLS.includes(want) ? want : PROTOCOLS[1], capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "storklift", title: "Storklift", version: "1.0.0" }, instructions: INSTRUCTIONS });
    }
    case "ping": return ok({});
    case "tools/list": return ok({ tools: TOOLS });
    case "resources/list": return ok({ resources: [] });
    case "prompts/list": return ok({ prompts: [] });
    case "tools/call": {
      const name = m.params && m.params.name, args = (m.params && m.params.arguments) || {};
      const st = await loadState(uid);
      const res = (t: string, isError = false) => ok({ content: [{ type: "text", text: t }], isError });
      if (!st) return res("Na tym koncie nie ma jeszcze zapisanych danych. Zaloguj się w aplikacji Storklift tym samym adresem e-mail, żeby treningi trafiły na konto.");
      try {
        if (name === "podsumowanie") return res(toolSummary(st.S, st.updated));
        if (name === "treningi") return res(toolWorkouts(st.S, args));
        if (name === "plan") return res(toolPlan(st.S, args));
        if (name === "cwiczenie") return res(toolExercise(st.S, args));
        return { jsonrpc: "2.0", id, error: { code: -32602, message: `Nieznane narzędzie: ${name}` } };
      } catch (e) {
        console.error("tool error", name, e);
        return res("Nie udało się odczytać danych: " + String((e as Error)?.message || e), true);
      }
    }
    default: return { jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found" } };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const url = new URL(req.url);
  const i = url.pathname.indexOf("/storklift-mcp");
  const sub = (i >= 0 ? url.pathname.slice(i + "/storklift-mcp".length) : url.pathname).replace(/\/+$/, "") || "/";
  try {
    if (sub.startsWith("/.well-known/oauth-protected-resource") || sub === "/mcp/.well-known/oauth-protected-resource") return json(resourceMeta());
    if (sub.startsWith("/.well-known/oauth-authorization-server") || sub.startsWith("/.well-known/openid-configuration")) return json(authMeta());
    if (sub === "/register" && req.method === "POST") return await register(req);
    if (sub === "/authorize" && req.method === "GET") return await authorize(url);
    if (sub === "/approve" && req.method === "POST") return await approve(req);
    if (sub === "/token" && req.method === "POST") return await token(req);
    if (sub === "/mcp" || (sub === "/" && req.method === "POST")) return await mcp(req);
    if (sub === "/") return json({ name: "Storklift MCP", connector_url: `${BASE}/mcp`, info: "Dodaj ten adres jako łącznik w Claude (Ustawienia → Łączniki)." });
    return json({ error: "not_found" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: "server_error" }, 500);
  }
});
