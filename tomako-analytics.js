// Tomako product analytics: page views, sessions and business events for the Tomako data dashboard.
// Written into this project by Tomako. No cookies, no third-party script; events go to Tomako only.
// Docs: https://tomako.ai  ·  Remove this file and its calls to stop sending data.

const KEY = "tkp_Vzau5n3sLcMbXJn7pQDRP83VCpyH";
const ENDPOINT = "https://test.tomako.ai/api/public/product-events/v1/e";
// Which Tomako setup wrote this code: the dashboard counts a setup as live only from events carrying it.
const REV = "976e1e08053d4b75";
const SESSION_IDLE_MS = 30 * 60 * 1000;
const FLUSH_DELAY_MS = 1000;

                                                                               
                    
                
                  
                    
                     
                  
                    
              
                    
                          
  

let queue                = [];
let timer                                           ;
let started = false;
let lastPath = "";

const browser = () => typeof window !== "undefined" && typeof document !== "undefined";

function id()         {
  try {
    return crypto.randomUUID().replace(/-/g, "");
  } catch {
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
}

function stored(storage                     , name        , make              )         {
  try {
    const value = storage?.getItem(name);
    if (value) return value;
    const fresh = make();
    storage?.setItem(name, fresh);
    return fresh;
  } catch {
    return make();
  }
}

function distinctId()         {
  return stored(window.localStorage, "tk_did", id);
}

function sessionId()         {
  const now = Date.now();
  try {
    const raw = window.sessionStorage.getItem("tk_sid");
    const [sid, last] = raw ? raw.split(":") : [];
    const current = sid && last && now - Number(last) < SESSION_IDLE_MS ? sid : id();
    window.sessionStorage.setItem("tk_sid", `${current}:${now}`);
    return current;
  } catch {
    return "nosession";
  }
}

function userId()                     {
  try {
    return window.localStorage.getItem("tk_uid") || undefined;
  } catch {
    return undefined;
  }
}

function send(events               , leaving         ) {
  if (!events.length) return;
  const body = JSON.stringify({ key: KEY, rev: REV, events });
  // text/plain keeps this a simple request: no CORS preflight, works from any domain.
  if (leaving && navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: "text/plain" }))) return;
  fetch(ENDPOINT, { method: "POST", body, keepalive: true, credentials: "omit", headers: { "Content-Type": "text/plain" } })
    .catch(() => {});
}

function flush(leaving = false) {
  if (timer) clearTimeout(timer);
  timer = undefined;
  while (queue.length) send(queue.splice(0, 50), leaving);
}

// Campaign parameters are all the dashboard reads from a URL; nothing else in the query string leaves the page
// (it can hold tokens, emails or order details).
const KEPT_PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];

function pageUrl()         {
  const kept = new URLSearchParams();
  try {
    const query = new URLSearchParams(location.search);
    for (const name of KEPT_PARAMS) {
      const value = query.get(name);
      if (value) kept.set(name, value);
    }
  } catch {
    /* unusual URL: send the path only */
  }
  const search = kept.toString();
  return location.origin + location.pathname + (search ? `?${search}` : "");
}

function referrerUrl()                     {
  if (!document.referrer) return undefined;
  try {
    const ref = new URL(document.referrer);
    return ref.origin === location.origin ? undefined : ref.origin + ref.pathname;
  } catch {
    return undefined;
  }
}

function enqueue(event        , properties             ) {
  if (!browser()) return;
  queue.push({
    event,
    eventId: id(),
    timestamp: Date.now(),
    distinctId: distinctId(),
    userId: userId(),
    sessionId: sessionId(),
    url: pageUrl(),
    referrer: referrerUrl(),
    properties,
  });
  if (!timer) timer = setTimeout(() => flush(), FLUSH_DELAY_MS);
}

function pageview() {
  const path = location.pathname + location.search;
  if (path === lastPath) return;
  lastPath = path;
  enqueue("$pageview");
}

/** Call once in the browser (root layout / entry). Records page views, including client-side navigation. */
export function initAnalytics() {
  if (!browser() || started) return;
  started = true;
  pageview();
  for (const method of ["pushState", "replaceState"]         ) {
    const original = history[method];
    history[method] = function (               ...args                                  ) {
      const result = original.apply(this, args);
      setTimeout(pageview, 0);
      return result;
    };
  }
  window.addEventListener("popstate", () => setTimeout(pageview, 0));
  window.addEventListener("pagehide", () => flush(true));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush(true);
  });
}

/** Track a business event declared in the site's plan. Never pass emails, names or other personal data. */
export function track(event        , properties             ) {
  enqueue(event, properties);
}

/** After sign-in: ties this visitor's events to your own user id (not an email). */
export function identify(id                 ) {
  if (!browser()) return;
  try {
    window.localStorage.setItem("tk_uid", String(id));
  } catch {
    /* private mode */
  }
}

/** After sign-out. */
export function resetAnalytics() {
  if (!browser()) return;
  try {
    window.localStorage.removeItem("tk_uid");
    window.localStorage.removeItem("tk_did");
  } catch {
    /* private mode */
  }
}
