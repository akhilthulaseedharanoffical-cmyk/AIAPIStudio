import { useEffect, useMemo, useRef, useState } from "react";
import {
  applyMapping, aiGenerate, createCollection, createEnvironment,
  createRequest, createTest, createWorkflow, deleteRequest, execute,
  getCollections, getEnvironments, getRequests, getTests, getWorkflows,
  updateRequest,
} from "./api";
import type { ApiRequest } from "./api";
import { THEMES, DEFAULT_THEME_ID } from "./themes";
import type { ThemeId } from "./themes";
import "./styles.css";

// ─── Types & Constants ────────────────────────────────────────────────────────
type Page = "Requests" | "Collections" | "Environments" | "Workflows" | "Tests" | "Documentation" | "AI Assistant" | "Mapping" | "Interactive Sessions" | "Import & Export";

// ─── Mapping Types & Flight Data Defaults ─────────────────────────────────────
export type TransformationType =
  | "Direct Copy"
  | "String"
  | "Integer"
  | "Decimal"
  | "Boolean"
  | "Uppercase"
  | "Lowercase"
  | "Date Formatting"
  | "Concatenation";

export type InteractiveComponentType = "Card" | "Table Row" | "Form Field" | "Dropdown Option" | "Selection Button";

export interface MappingRuleItem {
  id: string;
  sourcePath: string;
  targetPath: string;
  transformation: TransformationType;
  required: boolean;
  defaultValue?: string;
  interactiveEnabled?: boolean;
  interactiveLabel?: string;
  interactiveComponent?: InteractiveComponentType;
}

export interface InteractiveSessionConfig {
  id: string;
  name: string;
  description: string;
  mappingConnectionId: string;
  requestId?: string;
  layout: "Cards" | "Table" | "Form";
}

export interface MappingConnection {
  id: string;
  name: string;
  sourceRequestId?: string;
  targetRequestId?: string;
  sourceName: string;
  targetName: string;
  rules: MappingRuleItem[];
  sampleSourceJson: string;
}

const defaultFlightConnections: MappingConnection[] = [
  {
    id: "conn-flight-1",
    name: "Availability ➔ Pricing",
    sourceName: "Flight Availability API",
    targetName: "Pricing Calculation API",
    sampleSourceJson: JSON.stringify({
      flight: {
        id: "FL123",
        origin: "DXB",
        destination: "COK",
        departureDate: "2026-10-15T08:30:00Z",
        seatsAvailable: 4,
        isDirect: true
      }
    }, null, 2),
    rules: [
      { id: "r1", sourcePath: "$.flight.id", targetPath: "flightId", transformation: "Direct Copy", required: true, interactiveEnabled: true, interactiveLabel: "Flight ID", interactiveComponent: "Selection Button" },
      { id: "r2", sourcePath: "$.flight.origin", targetPath: "route.from", transformation: "Uppercase", required: true, interactiveEnabled: true, interactiveLabel: "Origin", interactiveComponent: "Card" },
      { id: "r3", sourcePath: "$.flight.destination", targetPath: "route.to", transformation: "Uppercase", required: true, interactiveEnabled: true, interactiveLabel: "Destination", interactiveComponent: "Card" },
      { id: "r4", sourcePath: "$.flight.departureDate", targetPath: "date", transformation: "Date Formatting", required: false, interactiveEnabled: true, interactiveLabel: "Departure Date", interactiveComponent: "Table Row" },
      { id: "r5", sourcePath: "$.flight.seatsAvailable", targetPath: "passengerCount", transformation: "Integer", required: true, interactiveEnabled: true, interactiveLabel: "Seats Available", interactiveComponent: "Dropdown Option" }
    ]
  },
  {
    id: "conn-flight-2",
    name: "Pricing ➔ SSR (Special Services)",
    sourceName: "Pricing Calculation API",
    targetName: "SSR & Baggage Selection API",
    sampleSourceJson: JSON.stringify({
      pricing: {
        quoteId: "QTE-99882",
        currency: "USD",
        baseFare: 420.50,
        tax: 35.00,
        total: 455.50
      },
      flightId: "FL123"
    }, null, 2),
    rules: [
      { id: "r6", sourcePath: "$.pricing.quoteId", targetPath: "bookingQuoteId", transformation: "Direct Copy", required: true, interactiveEnabled: true, interactiveLabel: "Quote ID", interactiveComponent: "Selection Button" },
      { id: "r7", sourcePath: "$.flightId", targetPath: "flightRef", transformation: "Direct Copy", required: true, interactiveEnabled: true, interactiveLabel: "Flight Reference", interactiveComponent: "Card" },
      { id: "r8", sourcePath: "$.pricing.currency", targetPath: "requestedCurrency", transformation: "Uppercase", required: true, interactiveEnabled: true, interactiveLabel: "Currency", interactiveComponent: "Dropdown Option" }
    ]
  },
  {
    id: "conn-flight-3",
    name: "Pricing ➔ Booking Order",
    sourceName: "Pricing Calculation API",
    targetName: "Booking & PNR Generation API",
    sampleSourceJson: JSON.stringify({
      pricing: {
        quoteId: "QTE-99882",
        currency: "USD",
        total: 455.50
      },
      passenger: {
        firstName: "john",
        lastName: "doe"
      }
    }, null, 2),
    rules: [
      { id: "r9", sourcePath: "$.pricing.quoteId", targetPath: "quoteId", transformation: "Direct Copy", required: true, interactiveEnabled: true, interactiveLabel: "Quote ID", interactiveComponent: "Selection Button" },
      { id: "r10", sourcePath: "$.pricing.total", targetPath: "authorizedAmount", transformation: "Decimal", required: true, interactiveEnabled: true, interactiveLabel: "Total Amount", interactiveComponent: "Card" },
      { id: "r11", sourcePath: "$.passenger.firstName", targetPath: "pnr.leadPax", transformation: "Uppercase", required: true, interactiveEnabled: true, interactiveLabel: "Lead Passenger", interactiveComponent: "Form Field" }
    ]
  }
];

const nav: { name: Page; icon: string; hint: string }[] = [
  { name: "Requests",      icon: "↗", hint: "Build and execute HTTP requests" },
  { name: "Collections",   icon: "▤", hint: "Organize requests into collections" },
  { name: "Environments",  icon: "◇", hint: "Manage reusable variables" },
  { name: "Workflows",     icon: "⇄", hint: "Chain API operations" },
  { name: "Tests",         icon: "✓", hint: "Define request assertions" },
  { name: "Mapping",       icon: "⌘", hint: "Map fields from JSON responses and connect each rule to an interactive session" },
  { name: "Interactive Sessions", icon: "▣", hint: "Design interactive response screens linked to mapping rules" },
  { name: "Documentation", icon: "▧", hint: "API documentation and usage" },
  { name: "AI Assistant",  icon: "✦", hint: "Generate requests and analyze errors" },
  { name: "Import & Export", icon: "⇩", hint: "Import OpenAPI JSON or cURL" },
];

const emptyRequest: ApiRequest = {
  name: "Untitled request",
  method: "GET",
  url: "https://jsonplaceholder.typicode.com/posts/1",
  headersJson: '{\n  "Accept": "application/json"\n}',
  queryJson: "{}",
  body: "",
  bodyContentType: "application/json",
  interactiveEnabled: true,
};

// ─── Ripple utility ───────────────────────────────────────────────────────────
function spawnRipple(e: MouseEvent) {
  const btn = (e.target as Element).closest("button");
  if (!btn || btn.disabled) return;
  const rect = btn.getBoundingClientRect();
  const size = Math.max(btn.clientWidth, btn.clientHeight);
  const ripple = document.createElement("span");
  ripple.className = "ripple";
  ripple.style.cssText = [
    `width:${size}px`,
    `height:${size}px`,
    `left:${e.clientX - rect.left - size / 2}px`,
    `top:${e.clientY - rect.top - size / 2}px`,
  ].join(";");
  btn.style.position = "relative";
  btn.style.overflow = "hidden";
  btn.appendChild(ripple);
  setTimeout(() => ripple.remove(), 560);
}

// ─── ThemeSelector component ──────────────────────────────────────────────────
interface ThemeSelectorProps {
  themeId: ThemeId;
  onChange: (id: ThemeId) => void;
  customColors: Record<string, string>;
  onCustomColor: (key: string, val: string) => void;
  onReset: () => void;
}

function ThemeSelector({ themeId, onChange, customColors, onCustomColor, onReset }: ThemeSelectorProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = THEMES.find(t => t.id === themeId) || THEMES[0];

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const customEntries: [string, string, string][] = [
    ["--accent-1",   "Accent",      customColors["--accent-1"]   || current.vars["--accent-1"]],
    ["--bg-panel",   "Panel BG",    customColors["--bg-panel"]   || current.vars["--bg-panel"]],
    ["--bg-sidebar", "Sidebar BG",  customColors["--bg-sidebar"] || current.vars["--bg-sidebar"]],
    ["--text-primary","Text",       customColors["--text-primary"]|| current.vars["--text-primary"]],
  ];

  return (
    <div className="theme-selector" ref={ref}>
      <button
        className="theme-toggle-btn"
        onClick={() => setOpen(o => !o)}
        title="Customize theme"
      >
        🎨
      </button>

      {open && (
        <div className="theme-panel" onClick={e => e.stopPropagation()}>
          <div className="theme-panel-title">Choose Theme</div>
          <div className="theme-grid">
            {THEMES.map(t => (
              <button
                key={t.id}
                className={`theme-chip${themeId === t.id ? " theme-active" : ""}`}
                onClick={() => { onChange(t.id); }}
                title={t.name}
              >
                <span className="theme-chip-icon">{t.icon}</span>
                <span className="theme-chip-name">{t.name}</span>
              </button>
            ))}
          </div>

          <div className="theme-divider" />
          <div className="theme-panel-title">Custom Colors</div>
          <div className="theme-custom-grid">
            {customEntries.map(([key, label, val]) => (
              <div className="theme-custom-row" key={key}>
                <label htmlFor={`cc-${key}`}>{label}</label>
                <input
                  id={`cc-${key}`}
                  type="color"
                  className="color-swatch"
                  value={val}
                  onChange={e => onCustomColor(key, e.target.value)}
                />
              </div>
            ))}
          </div>
          <button className="theme-reset-btn" onClick={onReset}>
            ↺ Reset custom colors
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  // ── Theme state ──
  const [themeId, setThemeId] = useState<ThemeId>(
    () => (localStorage.getItem("aiapistudio.theme") as ThemeId) || DEFAULT_THEME_ID
  );
  const [customColors, setCustomColors] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem("aiapistudio.customColors") || "{}"); }
    catch { return {}; }
  });

  useEffect(() => {
    const theme = THEMES.find(t => t.id === themeId) || THEMES[0];
    const root = document.documentElement;
    Object.entries(theme.vars).forEach(([k, v]) => root.style.setProperty(k, v));
    Object.entries(customColors).forEach(([k, v]) => root.style.setProperty(k, v));
    localStorage.setItem("aiapistudio.theme", themeId);
  }, [themeId, customColors]);

  function handleCustomColor(key: string, val: string) {
    setCustomColors(prev => {
      const next = { ...prev, [key]: val };
      localStorage.setItem("aiapistudio.customColors", JSON.stringify(next));
      return next;
    });
  }

  function resetCustomColors() {
    setCustomColors({});
    localStorage.removeItem("aiapistudio.customColors");
  }

  // ── Global ripple effect ──
  useEffect(() => {
    document.addEventListener("click", spawnRipple);
    return () => document.removeEventListener("click", spawnRipple);
  }, []);

  // ── Page & data state ──
  const [page, setPage]           = useState<Page>("Requests");
  const [requests, setRequests]   = useState<ApiRequest[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [environments, setEnvironments] = useState<any[]>([]);
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [tests, setTests]         = useState<any[]>([]);

  // ── Request builder state ──
  const [draft, setDraft]         = useState<ApiRequest>(emptyRequest);
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [response, setResponse]   = useState<any>();
  const [error, setError]         = useState("");
  const [notice, setNotice]       = useState("");
  const [busy, setBusy]           = useState(false);

  // ── Response tabs ──
  const [responseTab, setResponseTab] = useState("Pretty");

  // ── AI assistant ──
  const [aiPrompt, setAiPrompt]   = useState("");
  const [aiResult, setAiResult]   = useState("");

  // ── Resource forms ──
  const [formName, setFormName]           = useState("");
  const [formProjectId, setFormProjectId] = useState("");
  const [formRequestId, setFormRequestId] = useState("");
  const [formJson, setFormJson]           = useState("{}");

  // ── Mapping State (Connections, Rule Pipeline & Test Execution) ──
  const [connections, setConnections] = useState<MappingConnection[]>(() => {
    try {
      const saved = localStorage.getItem("aiapistudio.connections");
      return saved ? JSON.parse(saved) : defaultFlightConnections;
    } catch {
      return defaultFlightConnections;
    }
  });
  const [activeConnId, setActiveConnId] = useState<string>(() => connections[0]?.id || "conn-flight-1");
  const [interactiveSessions, setInteractiveSessions] = useState<InteractiveSessionConfig[]>(() => {
    try {
      const saved = localStorage.getItem("aiapistudio.interactiveSessions");
      if (saved) return JSON.parse(saved);
    } catch { /* recreate local session configuration */ }
    return connections.map(c => ({
      id: `session-${c.id}`, name: `${c.name} Interactive`, description: `Interactive screen for ${c.sourceName} to ${c.targetName}.`,
      mappingConnectionId: c.id, layout: "Cards" as const
    }));
  });
  const [activeSessionId, setActiveSessionId] = useState<string>("");
  const [selectedInteractiveValues, setSelectedInteractiveValues] = useState<Record<string, unknown>>(() => {
    try { return JSON.parse(localStorage.getItem("aiapistudio.interactiveSelections") || "{}"); } catch { return {}; }
  });
  const [mappingResult, setMappingResult] = useState("");
  const [mappingTestInput, setMappingTestInput] = useState<string>("");
  const [pickerModalOpen, setPickerModalOpen] = useState(false);
  const [pickerRole, setPickerRole] = useState<"source" | "target">("source");

  // Save connections changes
  const saveConnections = (updated: MappingConnection[]) => {
    setConnections(updated);
    try {
      localStorage.setItem("aiapistudio.connections", JSON.stringify(updated));
    } catch {}
  };

  const activeConn = useMemo(() => {
    return connections.find(c => c.id === activeConnId) || connections[0];
  }, [connections, activeConnId]);
  const activeSession = useMemo(() => {
    return interactiveSessions.find(x => x.id === activeSessionId)
      || interactiveSessions.find(x => x.mappingConnectionId === activeConn?.id)
      || interactiveSessions[0];
  }, [interactiveSessions, activeSessionId, activeConn?.id]);

  useEffect(() => {
    setInteractiveSessions(current => {
      const next = [...current];
      let changed = false;
      for (const conn of connections) {
        if (!next.some(x => x.mappingConnectionId === conn.id)) {
          next.push({ id: `session-${conn.id}`, name: `${conn.name} Interactive`, description: `Interactive screen for ${conn.sourceName} to ${conn.targetName}.`, mappingConnectionId: conn.id, layout: "Cards" });
          changed = true;
        }
      }
      const existingIds = new Set(connections.map(c => c.id));
      const filtered = next.filter(x => existingIds.has(x.mappingConnectionId));
      if (filtered.length !== next.length) changed = true;
      if (changed) {
        try { localStorage.setItem("aiapistudio.interactiveSessions", JSON.stringify(filtered)); } catch { /* browser storage is optional */ }
        return filtered;
      }
      return current;
    });
  }, [connections]);

  useEffect(() => {
    try { localStorage.setItem("aiapistudio.interactiveSessions", JSON.stringify(interactiveSessions)); } catch { /* browser storage is optional */ }
  }, [interactiveSessions]);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.type !== "aiapistudio-interactive-selection") return;
      const { ruleId, label, value } = event.data as { ruleId: string; label: string; value: unknown };
      setSelectedInteractiveValues(previous => {
        const next = { ...previous, [ruleId]: value };
        try { localStorage.setItem("aiapistudio.interactiveSelections", JSON.stringify(next)); } catch { /* optional */ }
        return next;
      });
      setNotice(`Interactive selection received: ${label} = ${String(value)}. You can use it in the Mapping workbench.`);
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, []);

  // Sync sample JSON to test input when active connection changes
  useEffect(() => {
    if (activeConn) {
      setMappingTestInput(activeConn.sampleSourceJson || "{}");
      setMappingResult("");
    }
  }, [activeConn?.id]);

  // ── Import ──
  const [importKind, setImportKind]       = useState<"curl" | "openapi">("curl");
  const [importText, setImportText]       = useState("");
  const [importMessage, setImportMessage] = useState("");

  // ── Request config tabs ──
  const [requestTab, setRequestTab] = useState<"Params" | "Authorization" | "Headers" | "Body" | "Scripts" | "Settings">("Params");
  const [authType, setAuthType]           = useState("none");
  const [bearerToken, setBearerToken]     = useState("");
  const [basicUsername, setBasicUsername] = useState("");
  const [basicPassword, setBasicPassword] = useState("");
  const [apiKeyName, setApiKeyName]       = useState("x-api-key");
  const [apiKeyValue, setApiKeyValue]     = useState("");
  const [apiKeyLocation, setApiKeyLocation] = useState("header");
  const [paramsRows, setParamsRows]       = useState<{ key: string; value: string; description: string; enabled: boolean }[]>([{ key: "", value: "", description: "", enabled: true }]);
  const [bodyMode, setBodyMode]           = useState("raw");
  const [preScript, setPreScript]         = useState("");
  const [testScript, setTestScript]       = useState("");
  const [timeoutMs, setTimeoutMs]         = useState(30000);
  const [followRedirects, setFollowRedirects] = useState(true);
  const [verifySsl, setVerifySsl]         = useState(true);
  const [scriptStatus, setScriptStatus]   = useState("");
  const [testResults, setTestResults]     = useState<string[]>([]);

  // ── Config persistence ──
  const configKey = () => `aiapistudio.request-config.${selectedId || draft.name || "draft"}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(configKey()) || localStorage.getItem(`aiapistudio.request-config.${draft.name || "draft"}`);
      if (!raw) return;
      const c = JSON.parse(raw);
      setAuthType(c.authType || "none");
      setParamsRows(c.paramsRows?.length ? c.paramsRows : [{ key: "", value: "", description: "", enabled: true }]);
      setPreScript(c.preScript || "");
      setTestScript(c.testScript || "");
      setTimeoutMs(c.timeoutMs || 30000);
      setFollowRedirects(c.followRedirects ?? true);
      setVerifySsl(c.verifySsl ?? true);
      setApiKeyName(c.apiKeyName || "x-api-key");
      setApiKeyLocation(c.apiKeyLocation || "header");
      setApiKeyValue(sessionStorage.getItem(`aiapistudio.apikey.${selectedId || draft.name || "draft"}`) || "");
      setBasicUsername(c.basicUsername || "");
      setBasicPassword(sessionStorage.getItem(`aiapistudio.basicpass.${selectedId || draft.name || "draft"}`) || "");
      setBearerToken(sessionStorage.getItem(`aiapistudio.token.${selectedId || draft.name || "draft"}`) || "");
    } catch { /* ignore */ }
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  function saveAdvancedConfig() {
    try {
      const config = { authType, paramsRows, preScript, testScript, timeoutMs, followRedirects, verifySsl, apiKeyName, apiKeyLocation, basicUsername };
      localStorage.setItem(configKey(), JSON.stringify(config));
      localStorage.setItem(`aiapistudio.request-config.${draft.name || "draft"}`, JSON.stringify(config));
      sessionStorage.setItem(`aiapistudio.token.${selectedId || draft.name || "draft"}`, bearerToken);
      sessionStorage.setItem(`aiapistudio.apikey.${selectedId || draft.name || "draft"}`, apiKeyValue);
      sessionStorage.setItem(`aiapistudio.basicpass.${selectedId || draft.name || "draft"}`, basicPassword);
      setNotice("Request configuration saved in this browser. Token is kept in session storage.");
    } catch (e) {
      setError(`Could not save configuration: ${String(e)}`);
    }
  }

  function applyParamsToDraft() {
    const q: any = {};
    paramsRows.filter(r => r.enabled && r.key.trim()).forEach(r => (q[r.key.trim()] = r.value));
    setField("queryJson", JSON.stringify(q, null, 2));
  }

  function buildAuthHeaders(headers: Record<string, string>) {
    if (authType === "bearer" && bearerToken.trim()) headers.Authorization = `Bearer ${bearerToken.trim()}`;
    else if (authType === "basic") headers.Authorization = `Basic ${btoa(`${basicUsername}:${basicPassword}`)}`;
    else if (authType === "apiKey" && apiKeyLocation === "header" && apiKeyName.trim()) headers[apiKeyName] = apiKeyValue;
    return headers;
  }

  function runBasicResponseTests(body: string, statusCode?: number) {
    if (!testScript.trim()) { setTestResults([]); setScriptStatus("No post-response tests configured."); return; }
    try {
      const json = JSON.parse(body);
      const out: string[] = [];
      for (const raw of testScript.split("\n").map(x => x.trim()).filter(Boolean)) {
        const m = raw.match(/^(status|body\.[\w.$-]+)\s*(===|==|!==|!=)\s*(.+)$/);
        if (!m) { out.push(`SKIP: Unsupported assertion: ${raw}`); continue; }
        const expectedRaw = m[3].trim();
        let expected: any = expectedRaw;
        try { expected = JSON.parse(expectedRaw); } catch { expected = expectedRaw.replace(/^['"]|['"]$/g, ""); }
        const actual: any = m[1] === "status" ? statusCode : m[1].slice(5).split(".").reduce((v: any, k: string) => v?.[k], json);
        const ok = m[2].startsWith("!") ? actual !== expected : actual == expected;
        out.push(`${ok ? "PASS" : "FAIL"}: ${raw} (actual: ${String(actual)})`);
      }
      setTestResults(out);
      setScriptStatus("Safe assertion runner completed. Arbitrary JavaScript is not executed.");
    } catch (e) {
      setTestResults([`ERROR: Response is not valid JSON: ${String(e)}`]);
      setScriptStatus("Tests could not run.");
    }
  }

  const load = async () => {
    setError("");
    try { setRequests(await getRequests()); }
    catch (e) { setError(`Could not load saved requests: ${String(e)}. Check that the API is running and VITE_API_BASE_URL is correct.`); }
    try { setCollections(await getCollections()); } catch { /* ok */ }
    try { setEnvironments(await getEnvironments()); } catch { /* ok */ }
    try { setWorkflows(await getWorkflows()); } catch { /* ok */ }
    try { setTests(await getTests()); } catch { /* ok */ }
  };
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const setField = (key: keyof ApiRequest, value: any) => setDraft(d => ({ ...d, [key]: value }));

  async function send() {
    setBusy(true); setError(""); setNotice("");
    try {
      let h: any, q: any;
      try { h = JSON.parse(draft.headersJson || "{}"); q = JSON.parse(draft.queryJson || "{}"); }
      catch { throw new Error("Headers and query parameters must be valid JSON."); }
      paramsRows.filter(r => r.enabled && r.key.trim()).forEach(r => (q[r.key.trim()] = r.value));
      h = buildAuthHeaders(h);
      if (authType === "apiKey" && apiKeyLocation === "query" && apiKeyName.trim()) q[apiKeyName] = apiKeyValue;
      const url = new URL(draft.url);
      Object.entries(q).forEach(([k, v]) => { if (v !== null && v !== undefined && String(v) !== "") url.searchParams.set(k, String(v)); });
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const result = await execute({ ...draft, url: url.toString(), headersJson: JSON.stringify(h), queryJson: JSON.stringify(q) }, controller.signal);
        setResponse(result); setNotice("Request completed.");
        runBasicResponseTests(result.body || "", result.statusCode);
      } finally { clearTimeout(timeout); }
    } catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  }

  async function saveRequest() {
    setBusy(true); setError("");
    try {
      const saved = selectedId ? await updateRequest(selectedId, draft) : await createRequest(draft);
      setSelectedId(saved.id); setDraft(saved);
      saveAdvancedConfig(); await load();
      setNotice("Request saved to the backend and advanced configuration saved locally.");
    } catch (e) { setError(`Save failed: ${String(e)}`); }
    finally { setBusy(false); }
  }

  async function removeRequest() {
    if (!selectedId) return;
    if (!window.confirm("Delete this saved request?")) return;
    try {
      await deleteRequest(selectedId);
      setSelectedId(undefined); setDraft(emptyRequest);
      await load(); setNotice("Request deleted.");
    } catch (e) { setError(String(e)); }
  }

  async function openInteractive() {
    if (!response && !activeConn) return;
    const interactiveBody = response?.body || mappingTestInput || activeConn?.sampleSourceJson || "{}";
    const w = window.open("", "AIAPIStudioInteractive", "width=900,height=760");
    if (!w) { setError("The browser blocked the interactive window. Allow pop-ups and try again."); return; }
    const safe = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
    let payload: any = {};
    try { payload = JSON.parse(interactiveBody); } catch { payload = { response: interactiveBody }; }
    const conn = activeConn;
    const session = interactiveSessions.find(x => x.mappingConnectionId === conn?.id);
    const rules = (conn?.rules || []).filter(r => r.interactiveEnabled !== false);
    const layoutClass = session?.layout === "Table" ? "table-layout" : session?.layout === "Form" ? "form-layout" : "cards-layout";
    const rows = rules.map(rule => {
      const raw = extractPath(payload, rule.sourcePath);
      const value = raw === undefined ? rule.defaultValue ?? "Not available in this response" : evaluateTransformation(raw, rule.transformation);
      const label = rule.interactiveLabel || rule.targetPath;
      const displayValue = safe(typeof value === "object" ? JSON.stringify(value) : value);
      const component = rule.interactiveComponent || "Card";
      const control = component === "Form Field"
        ? `<label class="field-label">Value<input data-interactive-input value="${displayValue}" /></label>`
        : component === "Dropdown Option"
          ? `<label class="field-label">Choose value<select data-interactive-input><option value="${displayValue}">${displayValue}</option></select></label>`
          : component === "Table Row"
            ? `<table><tbody><tr><th>${safe(label)}</th><td>${displayValue}</td></tr></tbody></table>`
            : `<div class="value">${displayValue}</div>`;
      return `<article class="item"><div class="kind">${safe(component)}</div><strong>${safe(label)}</strong>${control}<small>Rule: ${safe(rule.sourcePath)} → ${safe(rule.targetPath)}</small><button data-rule="${safe(rule.id)}" data-label="${safe(label)}" data-value="${displayValue}">Select value</button></article>`;
    }).join("");
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${safe(session?.name || "Interactive Session")}</title><style>body{font:14px Segoe UI,Arial,sans-serif;padding:24px;background:#f4f7fb;color:#172033;margin:0}header{margin-bottom:20px}h1{font-size:23px;margin:0 0 6px}.muted{color:#64748b}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}.item{background:#fff;border:1px solid #dce4ef;border-radius:12px;padding:16px;box-shadow:0 3px 12px #1720330a}.kind{font-size:10px;text-transform:uppercase;color:#2563eb;font-weight:700;margin-bottom:8px}.value{font-size:18px;font-weight:650;margin:12px 0;overflow-wrap:anywhere}small{display:block;color:#64748b;overflow-wrap:anywhere}button{margin-top:14px;border:0;border-radius:7px;padding:9px 12px;background:#2563eb;color:white;cursor:pointer}.field-label{display:block;font-size:11px;color:#64748b;margin-top:10px}.field-label input,.field-label select{display:block;width:100%;margin-top:5px;padding:8px;border:1px solid #cbd5e1;border-radius:6px}.item table{width:100%;border-collapse:collapse;margin:12px 0}.item th,.item td{text-align:left;padding:7px;border:1px solid #e2e8f0}.empty{padding:20px;background:white;border-radius:10px}</style></head><body><header><h1>${safe(session?.name || "Interactive Response")}</h1><div class="muted">${safe(session?.description || "Select values to send them back to AI API Studio Mapping.")}</div><p class="muted">Session linked to mapping: ${safe(conn?.name || "No mapping selected")}</p></header><main class="grid ${layoutClass}">${rows || `<div class="empty">No interactive rules are enabled for this mapping connection. Enable rules in Mapping → Interactive Binding.</div>`}</main><script>document.querySelectorAll('button[data-rule]').forEach(b=>b.addEventListener('click',()=>{const control=b.parentElement.querySelector('[data-interactive-input]');const value=control?control.value:(b.dataset.value||'');const data={type:'aiapistudio-interactive-selection',ruleId:b.dataset.rule,label:b.dataset.label,value};if(window.opener)window.opener.postMessage(data,window.location.origin);b.textContent='Selected ✓';b.style.background='#15803d'}))<\/script></body></html>`);
    w.document.close();
  }

  async function generate() {
    setBusy(true); setError("");
    try {
      const r = await aiGenerate(aiPrompt);
      setAiResult(r.content || JSON.stringify(r, null, 2));
      setNotice("AI response received.");
    } catch (e) { setError(`AI request failed: ${String(e)}. Configure the AI provider on the backend if it is not set up.`); }
    finally { setBusy(false); }
  }

  function importCurl() {
    setImportMessage("");
    try {
      const raw = importText.trim();
      if (!/^curl\s/i.test(raw)) throw new Error("Paste a cURL command beginning with curl.");
      const tokens = raw.match(/(?:[^\s"']+|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')+/g) || [];
      let method = "GET", url = "", body = "", headers: Record<string, string> = {};
      for (let i = 1; i < tokens.length; i++) {
        const t = tokens[i];
        const unquote = (v: string) => v.replace(/^['"]|['"]$/g, "");
        if (t === "-X" || t === "--request") { method = unquote(tokens[++i] || "GET").toUpperCase(); continue; }
        if (t === "-H" || t === "--header") { const h = unquote(tokens[++i] || ""); const at = h.indexOf(":"); if (at > 0) headers[h.slice(0, at).trim()] = h.slice(at + 1).trim(); continue; }
        if (t === "-d" || t === "--data" || t === "--data-raw" || t === "--data-binary") { body = unquote(tokens[++i] || ""); if (method === "GET") method = "POST"; continue; }
        if (t === "--url") { url = unquote(tokens[++i] || ""); continue; }
        if (!t.startsWith("-") && !url) url = unquote(t);
      }
      if (!url) throw new Error("Could not find a URL in the cURL command.");
      const u = new URL(url);
      const query: Record<string, string> = {};
      u.searchParams.forEach((v, k) => (query[k] = v));
      setDraft({ name: `Imported ${method} request`, method, url: `${u.origin}${u.pathname}`, headersJson: JSON.stringify(headers, null, 2), queryJson: JSON.stringify(query, null, 2), body, bodyContentType: headers["Content-Type"] || "application/json", interactiveEnabled: true });
      setSelectedId(undefined); setPage("Requests");
      setImportMessage("cURL parsed. Review the request and save it to persist it in the backend.");
      setNotice("Imported cURL into Request Builder. Review before sending.");
    } catch (e) { setImportMessage(String(e)); }
  }

  function importOpenApi() {
    setImportMessage("");
    try {
      const spec = JSON.parse(importText);
      const paths = spec.paths;
      if (!paths || typeof paths !== "object") throw new Error("OpenAPI JSON must contain a paths object.");
      const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
      let found: any;
      for (const [path, item] of Object.entries<any>(paths)) {
        for (const method of methods) { const op = item?.[method]; if (op) { found = { path, method: method.toUpperCase(), op }; break; } }
        if (found) break;
      }
      if (!found) throw new Error("No supported operation was found under paths.");
      const params: Record<string, string> = {};
      for (const x of (found.op.parameters || [])) { if (x.in === "query" && x.name) params[x.name] = String(x.example ?? x.schema?.example ?? ""); }
      const base = (spec.servers?.[0]?.url || "").replace(/\/$/, "");
      const url = base ? `${base}${found.path}` : found.path;
      setDraft({ name: found.op.summary || `${found.method} ${found.path}`, method: found.method, url, headersJson: JSON.stringify({ Accept: "application/json" }, null, 2), queryJson: JSON.stringify(params, null, 2), body: "", bodyContentType: "application/json", interactiveEnabled: true });
      setSelectedId(undefined); setPage("Requests");
      setNotice("Imported first OpenAPI operation into Request Builder. Review server URL, parameters, auth, and body before sending.");
    } catch (e) { setImportMessage(`OpenAPI import failed: ${String(e)}. This importer currently accepts OpenAPI JSON; YAML is not enabled.`); }
  }

  async function createItem(kind: Page) {
    setBusy(true); setError("");
    try {
      if (!formName.trim()) throw new Error("Enter a name first.");
      if (kind === "Collections") {
        if (!formProjectId) throw new Error("Enter a valid Project ID (GUID). The backend requires it.");
        await createCollection({ name: formName, projectId: formProjectId });
      } else if (kind === "Environments") {
        if (!formProjectId) throw new Error("Enter a valid Project ID (GUID). The backend requires it.");
        JSON.parse(formJson);
        await createEnvironment({ name: formName, projectId: formProjectId, variablesJson: formJson });
      } else if (kind === "Workflows") {
        if (!formProjectId) throw new Error("Enter a valid Project ID (GUID). The backend requires it.");
        await createWorkflow({ name: formName, projectId: formProjectId });
      } else if (kind === "Tests") {
        if (!formProjectId || !formRequestId) throw new Error("Project ID and Request ID are required.");
        JSON.parse(formJson);
        await createTest({ name: formName, projectId: formProjectId, requestId: formRequestId, assertionsJson: formJson });
      }
      setFormName(""); await load();
      setNotice(`${kind.slice(0, -1)} created.`);
    } catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  }

  // Evaluate single value transformation according to selected rule
  function evaluateTransformation(val: any, transform: TransformationType): any {
    if (val === undefined || val === null) return val;
    switch (transform) {
      case "Direct Copy":
        return val;
      case "String":
        return String(val);
      case "Integer": {
        const n = parseInt(String(val), 10);
        return isNaN(n) ? val : n;
      }
      case "Decimal": {
        const f = parseFloat(String(val));
        return isNaN(f) ? val : f;
      }
      case "Boolean":
        return Boolean(val && val !== "false" && val !== "0");
      case "Uppercase":
        return String(val).toUpperCase();
      case "Lowercase":
        return String(val).toLowerCase();
      case "Date Formatting": {
        try {
          const d = new Date(val);
          return isNaN(d.getTime()) ? String(val) : d.toISOString().split("T")[0];
        } catch {
          return String(val);
        }
      }
      case "Concatenation":
        return Array.isArray(val) ? val.join("-") : String(val);
      default:
        return val;
    }
  }

  // Extract JSONPath-like property
  function extractPath(obj: any, path: string): any {
    if (!obj) return undefined;
    const clean = path.replace(/^\$\.?/, "");
    if (!clean) return obj;
    const parts = clean.split(".");
    let curr = obj;
    for (const p of parts) {
      if (curr === undefined || curr === null) return undefined;
      curr = curr[p];
    }
    return curr;
  }

  // Set property at dot-separated path
  function setByPath(obj: any, path: string, val: any) {
    const clean = path.replace(/^\$\.?/, "");
    const parts = clean.split(".");
    let curr = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      const p = parts[i];
      if (!curr[p] || typeof curr[p] !== "object") {
        curr[p] = {};
      }
      curr = curr[p];
    }
    curr[parts[parts.length - 1]] = val;
  }

  // Execute full mapping flow
  async function doMapping() {
    setError("");
    setNotice("");
    try {
      if (!activeConn) throw new Error("Select a mapping connection first.");
      const sourceStr = mappingTestInput.trim() || activeConn.sampleSourceJson;
      if (!sourceStr) throw new Error("Source JSON is empty. Provide input to test.");

      let parsedSource: any;
      try {
        parsedSource = JSON.parse(sourceStr);
      } catch (e) {
        throw new Error(`Source is not valid JSON: ${String(e)}`);
      }

      // First try executing via Backend API if available
      let backendWorked = false;
      try {
        const backendRules = activeConn.rules.map(r => ({
          sourcePath: r.sourcePath.replace(/^\$\.?/, ""),
          targetPath: r.targetPath.replace(/^\$\.?/, "")
        }));
        const res = await applyMapping({ sourceJson: sourceStr, rules: backendRules });
        if (res && typeof res === "object") {
          // If backend returned mapped object
          setMappingResult(JSON.stringify(res, null, 2));
          backendWorked = true;
          setNotice(`Applied ${activeConn.name} mapping via backend service.`);
        }
      } catch {}

      // If backend was not reached or returned error, execute local engine with full transformation types
      if (!backendWorked) {
        const targetObj: any = {};
        for (const rule of activeConn.rules) {
          let rawVal = extractPath(parsedSource, rule.sourcePath);
          const selectedValue = selectedInteractiveValues[rule.id];
          if (selectedValue !== undefined) rawVal = selectedValue;
          if (rawVal === undefined) {
            if (rule.required && !rule.defaultValue) {
              throw new Error(`Required field '${rule.sourcePath}' not found in source payload and no interactive selection is available.`);
            }
            rawVal = rule.defaultValue;
          }
          const transformed = selectedValue !== undefined ? selectedValue : evaluateTransformation(rawVal, rule.transformation);
          setByPath(targetObj, rule.targetPath, transformed);
        }
        setMappingResult(JSON.stringify(targetObj, null, 2));
        setNotice(`Mapping engine applied ${activeConn.rules.length} rules successfully!`);
      }
    } catch (e) {
      setError(String(e));
    }
  }

  const bodyPretty = useMemo(() => {
    if (!response?.body) return "";
    try { return JSON.stringify(JSON.parse(response.body), null, 2); } catch { return response.body; }
  }, [response]);

  const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "http://localhost:51346";

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="shell">
      {/* HEADER */}
      <header>
        <div className="header-logo">
          <div className="header-logo-icon">✦</div>
          <b>AI API Studio</b>
        </div>
        <span>API Development &amp; Interactive Workflow Platform</span>
        <div className="header-right">
          <div className="header-status">
            <span className="online-dot" /> API workspace
          </div>
          <ThemeSelector
            themeId={themeId}
            onChange={id => setThemeId(id)}
            customColors={customColors}
            onCustomColor={handleCustomColor}
            onReset={resetCustomColors}
          />
        </div>
      </header>

      <div className="layout">
        {/* SIDEBAR */}
        <aside>
          <div className="side-title">Workspace</div>
          <div className="side-subtitle">Development</div>
          {nav.map(n => (
            <button
              key={n.name}
              className={`nav-button${page === n.name ? " active" : ""}`}
              onClick={() => { setPage(n.name); if (n.name === "Interactive Sessions" && activeConn) { const linked = interactiveSessions.find(x => x.mappingConnectionId === activeConn.id); if (linked) setActiveSessionId(linked.id); } setError(""); setNotice(""); }}
              title={n.hint}
            >
              <span className="nav-icon">{n.icon}</span>
              {n.name}
            </button>
          ))}
          <div className="sidebar-bottom">
            <div className="status-dot" />
            <span>API base</span>
            <small>{apiBase}</small>
          </div>
        </aside>

        {/* MAIN */}
        <main className="content-area">
          <div className="page-heading">
            <div>
              <div className="eyebrow">AI API Studio / Workspace</div>
              <h1>{page}</h1>
              <p>{nav.find(x => x.name === page)?.hint}</p>
            </div>
            {page === "Requests" && (
              <button className="primary" onClick={() => { setSelectedId(undefined); setDraft({ ...emptyRequest, name: "New request" }); setResponse(undefined); setNotice("New request draft created."); }}>
                ＋ New Request
              </button>
            )}
          </div>

          {notice && <div className="notice">{notice}</div>}
          {error   && <div className="error">{error}</div>}

          {/* ── REQUESTS PAGE ──────────────────────────────────────── */}
          {page === "Requests" && (
            <div className="request-layout">
              {/* Request builder */}
              <section className="panel request-panel">
                <div className="panel-heading">
                  <h2>Request Builder</h2>
                  <div className="button-group">
                    <button onClick={saveRequest} disabled={busy}>{selectedId ? "Update" : "Save"}</button>
                    {selectedId && <button onClick={removeRequest}>Delete</button>}
                  </div>
                </div>

                <label>Request name</label>
                <input value={draft.name} onChange={e => setField("name", e.target.value)} placeholder="Request name" />

                <label>Collection (required to save)</label>
                <select value={draft.apiCollectionId || ""} onChange={e => setField("apiCollectionId", e.target.value)}>
                  <option value="">Select a collection</option>
                  {collections.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>

                <div className="request-url">
                  <select value={draft.method} onChange={e => setField("method", e.target.value)}>
                    {["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"].map(x => <option key={x}>{x}</option>)}
                  </select>
                  <input value={draft.url} onChange={e => setField("url", e.target.value)} placeholder="https://api.example.com/resource" />
                  <button className="primary" onClick={send} disabled={busy}>
                    {busy ? <><span className="spinner" />Working…</> : "Send ▶"}
                  </button>
                </div>

                {/* Request sub-tabs */}
                <div className="request-tabs">
                  {(["Params", "Authorization", "Headers", "Body", "Scripts", "Settings"] as const).map(t => (
                    <button key={t} className={requestTab === t ? "selected" : ""} onClick={() => setRequestTab(t)}>
                      {t}{t === "Authorization" && authType !== "none" ? " •" : ""}
                    </button>
                  ))}
                </div>

                {requestTab === "Params" && (
                  <div className="config-tab">
                    <div className="config-help">Query parameters are added to the URL when you send the request.</div>
                    <div className="param-head"><span>Enabled</span><span>Key</span><span>Value</span><span>Description</span><span /></div>
                    {paramsRows.map((r, i) => (
                      <div className="param-row" key={i}>
                        <input type="checkbox" checked={r.enabled} onChange={e => setParamsRows(rows => rows.map((x, j) => i === j ? { ...x, enabled: e.target.checked } : x))} />
                        <input value={r.key}         placeholder="Key"         onChange={e => setParamsRows(rows => rows.map((x, j) => i === j ? { ...x, key: e.target.value } : x))} />
                        <input value={r.value}       placeholder="Value"       onChange={e => setParamsRows(rows => rows.map((x, j) => i === j ? { ...x, value: e.target.value } : x))} />
                        <input value={r.description} placeholder="Description" onChange={e => setParamsRows(rows => rows.map((x, j) => i === j ? { ...x, description: e.target.value } : x))} />
                        <button onClick={() => setParamsRows(rows => rows.filter((_, j) => j !== i))}>×</button>
                      </div>
                    ))}
                    <button onClick={() => setParamsRows(rows => [...rows, { key: "", value: "", description: "", enabled: true }])}>＋ Add parameter</button>
                    <button onClick={applyParamsToDraft}>Sync to query JSON</button>
                  </div>
                )}

                {requestTab === "Authorization" && (
                  <div className="config-tab">
                    <label>Authorization Type</label>
                    <select value={authType} onChange={e => setAuthType(e.target.value)}>
                      <option value="none">No Auth</option>
                      <option value="bearer">Bearer Token / JWT</option>
                      <option value="basic">Basic Auth</option>
                      <option value="apiKey">API Key</option>
                    </select>
                    {authType === "bearer" && <>
                      <label>Bearer Token</label>
                      <input type="password" autoComplete="off" value={bearerToken} onChange={e => setBearerToken(e.target.value)} placeholder="Paste access token or JWT" />
                      <p className="config-help">Sent as Authorization: Bearer [token]. The token is stored in session storage for this browser session.</p>
                    </>}
                    {authType === "basic" && <>
                      <label>Username</label>
                      <input value={basicUsername} onChange={e => setBasicUsername(e.target.value)} />
                      <label>Password</label>
                      <input type="password" value={basicPassword} onChange={e => setBasicPassword(e.target.value)} />
                    </>}
                    {authType === "apiKey" && <>
                      <label>Key name</label>
                      <input value={apiKeyName} onChange={e => setApiKeyName(e.target.value)} />
                      <label>Key value</label>
                      <input type="password" value={apiKeyValue} onChange={e => setApiKeyValue(e.target.value)} />
                      <label>Add to</label>
                      <select value={apiKeyLocation} onChange={e => setApiKeyLocation(e.target.value)}>
                        <option value="header">Header</option>
                        <option value="query">Query parameters</option>
                      </select>
                    </>}
                    <button className="primary" onClick={saveAdvancedConfig}>Save authorization configuration</button>
                  </div>
                )}

                {requestTab === "Headers" && (
                  <div className="config-tab">
                    <label>Headers JSON</label>
                    <textarea className="code-input body-input" value={draft.headersJson} onChange={e => setField("headersJson", e.target.value)} placeholder={'{\n  "Accept": "application/json"\n}'} />
                    <p className="config-help">Use a JSON object with string keys and values. Authorization headers are generated from the Authorization tab.</p>
                  </div>
                )}

                {requestTab === "Body" && (
                  <div className="config-tab">
                    <label>Body type</label>
                    <select value={bodyMode} onChange={e => setBodyMode(e.target.value)}>
                      <option value="none">None</option>
                      <option value="raw">Raw</option>
                      <option value="json">JSON</option>
                      <option value="xml">XML</option>
                      <option value="form">URL encoded form</option>
                    </select>
                    {bodyMode !== "none" && <>
                      <label>Body content type</label>
                      <select value={draft.bodyContentType || "application/json"} onChange={e => setField("bodyContentType", e.target.value)}>
                        <option value="application/json">application/json</option>
                        <option value="application/xml">application/xml</option>
                        <option value="text/plain">text/plain</option>
                        <option value="application/x-www-form-urlencoded">application/x-www-form-urlencoded</option>
                      </select>
                      <label>Request body</label>
                      <textarea className="code-input body-input" value={draft.body || ""} onChange={e => setField("body", e.target.value)} placeholder={'{\n  "example": true\n}'} />
                    </>}
                  </div>
                )}

                {requestTab === "Scripts" && (
                  <div className="config-tab">
                    <div className="config-help">Pre-request JavaScript is shown for authoring only in this build. Post-response assertions below run in a restricted assertion format; arbitrary JavaScript is not evaluated.</div>
                    <label>Pre-request Script (not executed)</label>
                    <textarea className="code-input" value={preScript} onChange={e => setPreScript(e.target.value)} placeholder={"// Prepare variables before sending (script runtime not enabled yet)"} />
                    <label>Post-response assertions (one per line)</label>
                    <textarea className="code-input" value={testScript} onChange={e => setTestScript(e.target.value)} placeholder={'status == 200\nbody.code == "200"'} />
                    <p className="config-help">Supported examples: status == 200, body.code == "200", body.data.id != null.</p>
                    <button className="primary" onClick={saveAdvancedConfig}>Save scripts</button>
                    {scriptStatus && <p className="config-help">{scriptStatus}</p>}
                    {testResults.length > 0 && <pre className="response-code">{testResults.join("\n")}</pre>}
                  </div>
                )}

                {requestTab === "Settings" && (
                  <div className="config-tab">
                    <label>Request timeout (milliseconds)</label>
                    <input type="number" min="1000" max="300000" value={timeoutMs} onChange={e => setTimeoutMs(Math.min(300000, Math.max(1000, Number(e.target.value) || 1000)))} />
                    <label className="check-label"><input type="checkbox" checked={followRedirects} onChange={e => setFollowRedirects(e.target.checked)} /> Follow redirects (backend default)</label>
                    <label className="check-label"><input type="checkbox" checked={verifySsl} onChange={e => setVerifySsl(e.target.checked)} /> Verify SSL certificates (recommended)</label>
                    <p className="config-help">These preferences are saved locally. Timeout/redirect/SSL enforcement must also be implemented in the .NET execution service to be enforced server-side.</p>
                    <button className="primary" onClick={saveAdvancedConfig}>Save settings</button>
                  </div>
                )}

                <div className="request-footnote">
                  ⚠ Requests are executed by your .NET API. Never paste production secrets into shared or source-controlled request files.
                </div>
              </section>

              {/* Response panel */}
              <section className="panel response-panel">
                <div className="panel-heading">
                  <h2>Response</h2>
                  {response && (
                    <span className={`status-chip ${response.statusCode >= 200 && response.statusCode < 400 ? "success" : "failure"}`}>
                      {response.statusCode} {response.reasonPhrase}
                    </span>
                  )}
                </div>

                {response ? (
                  <>
                    <div className="response-meta">
                      <span>⏱ {response.durationMs} ms</span>
                      <span>📄 {response.contentType || "Unknown content type"}</span>
                      <span>📏 {(response.body || "").length} chars</span>
                    </div>
                    <div className="tabs">
                      {["Pretty", "Raw", "Headers", "Interactive"].map(t => (
                        <button key={t} className={responseTab === t ? "selected" : ""} onClick={() => setResponseTab(t)}>{t}</button>
                      ))}
                      <button className="interactive-button" onClick={openInteractive}>Open Interactive ↗</button>
                    </div>
                    {responseTab === "Interactive" ? (
                      <div className="interactive-inline-panel">
                        <div className="interactive-inline-heading">
                          <div><b>{interactiveSessions.find(x => x.mappingConnectionId === activeConn?.id)?.name || "Interactive Response"}</b><p>Values are bound to rules in the currently selected Mapping connection.</p></div>
                          <button className="primary" onClick={openInteractive}>Open separate session ↗</button>
                        </div>
                        {(activeConn?.rules || []).filter(r => r.interactiveEnabled !== false).length ? (
                          <div className="interactive-component-grid">
                            {(activeConn?.rules || []).filter(r => r.interactiveEnabled !== false).map(rule => {
                              let source: any = {};
                              try { source = JSON.parse(response.body || "{}"); } catch { source = { response: response.body || "" }; }
                              const raw = extractPath(source, rule.sourcePath);
                              const value = raw === undefined ? rule.defaultValue ?? "Not available in this response" : evaluateTransformation(raw, rule.transformation);
                              const label = rule.interactiveLabel || rule.targetPath;
                              const saveInteractiveValue = (fallback: unknown, button: HTMLButtonElement) => { const control = button.parentElement?.querySelector("input, select") as HTMLInputElement | HTMLSelectElement | null; const chosen = control ? control.value : fallback; setSelectedInteractiveValues(previous => { const next = { ...previous, [rule.id]: chosen }; try { localStorage.setItem("aiapistudio.interactiveSelections", JSON.stringify(next)); } catch {} return next; }); setNotice(`Selected ${label} for mapping: ${String(chosen)}`); };
                              const component = rule.interactiveComponent || "Card";
                              return <article className="interactive-component-card" key={rule.id}><span className="interactive-type-label">{component}</span><b>{label}</b>{component === "Form Field" ? <label className="interactive-form-field">Value<input defaultValue={String(value ?? "")} /></label> : component === "Dropdown Option" ? <label className="interactive-form-field">Choose value<select defaultValue={String(value ?? "")}><option value={String(value ?? "")}>{String(value ?? "")}</option></select></label> : component === "Table Row" ? <table className="interactive-preview-table"><tbody><tr><th>{label}</th><td>{typeof value === "object" ? JSON.stringify(value) : String(value ?? "")}</td></tr></tbody></table> : <div className="interactive-value">{typeof value === "object" ? JSON.stringify(value) : String(value ?? "")}</div>}<small>{rule.sourcePath} → {rule.targetPath}</small><button onClick={e => saveInteractiveValue(value, e.currentTarget)}>Select value</button></article>;
                            })}
                          </div>
                        ) : <div className="empty-response"><b>No interactive rules configured</b><span>Open Mapping, enable a rule under Interactive Binding, then return here.</span><button onClick={() => setPage("Mapping")}>Configure mapping rules</button></div>}
                      </div>
                    ) : (
                      <pre className="response-code">
                        {responseTab === "Headers" ? JSON.stringify(parseJson(response.headersJson), null, 2)
                          : responseTab === "Raw" ? response.body
                          : bodyPretty}
                      </pre>
                    )}
                    <button style={{ marginTop: 10 }} onClick={() => navigator.clipboard?.writeText(response.body || "")}>
                      📋 Copy response
                    </button>
                  </>
                ) : (
                  <div className="empty-response">
                    <div className="empty-symbol">⇄</div>
                    <b>No response yet</b>
                    <span>Configure a request and select Send to inspect its response.</span>
                  </div>
                )}
              </section>

              {/* Saved requests */}
              <section className="panel saved-panel">
                <div className="panel-heading">
                  <h2>Saved Requests</h2>
                  <button onClick={() => void load()}>↻ Refresh</button>
                </div>
                {requests.length === 0 ? (
                  <p className="muted">No saved requests yet. Create one and select Save.</p>
                ) : (
                  <div className="saved-list">
                    {requests.map((r: any) => (
                      <button
                        key={r.id}
                        className={`saved-item${selectedId === r.id ? " chosen" : ""}`}
                        onClick={() => { setSelectedId(r.id); setDraft({ ...r }); setResponse(undefined); setError(""); }}
                      >
                        <span className={`method ${String(r.method).toLowerCase()}`}>{r.method}</span>
                        <span className="saved-details">
                          <b>{r.name}</b>
                          <small>{r.url}</small>
                        </span>
                        <span>›</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ── COLLECTIONS ──────────────────────────────────────────── */}
          {page === "Collections" && (
            <ResourcePage title="Collections" description="Group related API requests in reusable collections and view their chained mapping connections." items={collections} nameKey="name" onRefresh={load}>
              <div className="form-row">
                <input value={formName} onChange={e => setFormName(e.target.value)} placeholder="Collection name" />
                <input value={formProjectId} onChange={e => setFormProjectId(e.target.value)} placeholder="Project ID (GUID)" />
                <button className="primary" onClick={() => void createItem("Collections")} disabled={busy}>Create collection</button>
              </div>

              {/* Saved Requests under Collections & Chained Connections */}
              <div style={{ marginTop: 24, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <div style={{ background: "var(--bg-panel)", border: "1px solid var(--border)", borderRadius: 12, padding: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <h4 style={{ margin: 0, fontSize: 13, fontWeight: 700 }}>Saved Requests ({requests.length})</h4>
                    <span style={{ fontSize: 11, color: "var(--text-muted)" }}>Ready for Mapping</span>
                  </div>
                  {requests.length === 0 ? (
                    <p className="muted" style={{ fontSize: 11 }}>No saved requests yet.</p>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 220, overflowY: "auto" }}>
                      {requests.map((r: any) => (
                        <div key={r.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 10px", background: "var(--bg-input)", borderRadius: 8 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                            <span className={`method ${String(r.method).toLowerCase()}`}>{r.method}</span>
                            <span style={{ fontSize: 12, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.name}</span>
                          </div>
                          <button
                            style={{ padding: "4px 8px", fontSize: 10 }}
                            onClick={() => {
                              setSelectedId(r.id);
                              setDraft({ ...r });
                              setPage("Requests");
                            }}
                          >
                            Open ↗
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ background: "var(--bg-panel)", border: "1px solid var(--border)", borderRadius: 12, padding: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <h4 style={{ margin: 0, fontSize: 13, fontWeight: 700 }}>Active Mapping Connections ({connections.length})</h4>
                    <button
                      style={{ padding: "4px 8px", fontSize: 10 }}
                      onClick={() => setPage("Mapping")}
                    >
                      Manage ⌘
                    </button>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 220, overflowY: "auto" }}>
                    {connections.map(c => (
                      <div
                        key={c.id}
                        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 10px", background: "var(--bg-input)", borderRadius: 8, cursor: "pointer" }}
                        onClick={() => {
                          setActiveConnId(c.id);
                          setPage("Mapping");
                        }}
                      >
                        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                          <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-primary)" }}>{c.name}</span>
                          <span style={{ fontSize: 10, color: "var(--text-muted)" }}>{c.rules.length} transformation rules</span>
                        </div>
                        <span style={{ fontSize: 11, color: "var(--accent-1)", fontWeight: 700 }}>Open ›</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </ResourcePage>
          )}

          {/* ── ENVIRONMENTS ─────────────────────────────────────────── */}
          {page === "Environments" && (
            <ResourcePage title="Environments" description="Store environment variables as JSON. Secrets should be handled through backend credential storage." items={environments} nameKey="name" onRefresh={load}>
              <div className="form-row">
                <input value={formName} onChange={e => setFormName(e.target.value)} placeholder="Environment name" />
                <input value={formProjectId} onChange={e => setFormProjectId(e.target.value)} placeholder="Project ID (GUID)" />
              </div>
              <label>Variables JSON</label>
              <textarea className="code-input" value={formJson} onChange={e => setFormJson(e.target.value)} />
              <button className="primary" onClick={() => void createItem("Environments")} disabled={busy}>Create environment</button>
            </ResourcePage>
          )}

          {/* ── WORKFLOWS ────────────────────────────────────────────── */}
          {page === "Workflows" && (
            <ResourcePage title="Workflows" description="Create workflow records. Visual node editing and workflow execution are not yet exposed by the current backend." items={workflows} nameKey="name" onRefresh={load}>
              <div className="form-row">
                <input value={formName} onChange={e => setFormName(e.target.value)} placeholder="Workflow name" />
                <input value={formProjectId} onChange={e => setFormProjectId(e.target.value)} placeholder="Project ID (GUID)" />
                <button className="primary" onClick={() => void createItem("Workflows")} disabled={busy}>Create workflow</button>
              </div>
            </ResourcePage>
          )}

          {/* ── TESTS ────────────────────────────────────────────────── */}
          {page === "Tests" && (
            <ResourcePage title="API Tests" description="Save assertion definitions for a request. Test execution is not implemented by the current API yet." items={tests} nameKey="name" onRefresh={load}>
              <div className="form-row">
                <input value={formName}      onChange={e => setFormName(e.target.value)}      placeholder="Test name" />
                <input value={formProjectId} onChange={e => setFormProjectId(e.target.value)} placeholder="Project ID (GUID)" />
                <input value={formRequestId} onChange={e => setFormRequestId(e.target.value)} placeholder="Request ID (GUID)" />
              </div>
              <label>Assertions JSON</label>
              <textarea className="code-input" value={formJson} onChange={e => setFormJson(e.target.value)} />
              <button className="primary" onClick={() => void createItem("Tests")} disabled={busy}>Create test</button>
            </ResourcePage>
          )}

          {/* ── INTERACTIVE SESSION DESIGNER ─────────────────────────── */}
          {page === "Interactive Sessions" && (
            <div className="interactive-designer-layout">
              <section className="panel interactive-session-list">
                <div className="panel-heading"><h2>Sessions</h2><span className="muted">{interactiveSessions.length} linked</span></div>
                <p className="muted">Each Mapping connection has its own session. Enable or disable fields and configure their display type in the Mapping Rules table.</p>
                {interactiveSessions.map(session => {
                  const conn = connections.find(c => c.id === session.mappingConnectionId);
                  return <button key={session.id} className={`interactive-session-item${activeSession?.id === session.id ? " active" : ""}`} onClick={() => { setActiveSessionId(session.id); if (conn) setActiveConnId(conn.id); }}><b>{session.name}</b><small>{conn?.name || "Mapping connection missing"}</small><span>{conn?.rules.filter(r => r.interactiveEnabled !== false).length || 0} visible rules</span></button>;
                })}
                <button className="primary" onClick={() => { if (!activeConn) return; const existing = interactiveSessions.find(x => x.mappingConnectionId === activeConn.id); if (existing) { setActiveSessionId(existing.id); setNotice("This mapping connection already has a linked session. Edit its settings on the right."); return; } const created: InteractiveSessionConfig = { id: `session-${Date.now()}`, name: `${activeConn.name} Interactive`, description: "Interactive response session", mappingConnectionId: activeConn.id, layout: "Cards" }; setInteractiveSessions(prev => [...prev, created]); setActiveSessionId(created.id); }}>＋ Add Session for Current Mapping</button>
              </section>
              <section className="panel interactive-designer-main">
                {activeSession ? <>
                  <div className="panel-heading"><div><h2>Interactive Session Designer</h2><p className="muted">Configure the screen associated with a Mapping connection.</p></div><button className="primary" onClick={openInteractive}>Preview session ↗</button></div>
                  <div className="interactive-config-grid">
                    <div><label>Session name</label><input value={activeSession.name} onChange={e => setInteractiveSessions(prev => prev.map(x => x.id === activeSession.id ? { ...x, name: e.target.value } : x))} /></div>
                    <div><label>Mapping connection</label><select value={activeSession.mappingConnectionId} onChange={e => { const target = connections.find(c => c.id === e.target.value); if (!target) return; setInteractiveSessions(prev => prev.map(x => x.id === activeSession.id ? { ...x, mappingConnectionId: target.id } : x)); setActiveConnId(target.id); }}><option value="">Select mapping</option>{connections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
                    <div><label>Layout</label><select value={activeSession.layout} onChange={e => setInteractiveSessions(prev => prev.map(x => x.id === activeSession.id ? { ...x, layout: e.target.value as InteractiveSessionConfig["layout"] } : x))}><option>Cards</option><option>Table</option><option>Form</option></select></div>
                    <div><label>Associated API request (optional)</label><select value={activeSession.requestId || ""} onChange={e => setInteractiveSessions(prev => prev.map(x => x.id === activeSession.id ? { ...x, requestId: e.target.value || undefined } : x))}><option value="">Use current response / no fixed request</option>{requests.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
                    <div className="interactive-description-field"><label>Description</label><textarea value={activeSession.description} onChange={e => setInteractiveSessions(prev => prev.map(x => x.id === activeSession.id ? { ...x, description: e.target.value } : x))} rows={2} /></div>
                  </div>
                  <div className="interactive-rule-link-heading"><div><h3>Interactive Bindings</h3><p className="muted">These bindings come directly from the selected mapping's rule area. Changes to paths and transformations stay in Mapping.</p></div><button onClick={() => { setActiveConnId(activeSession.mappingConnectionId); setPage("Mapping"); }}>Edit mapping rules →</button></div>
                  {(() => { const conn = connections.find(c => c.id === activeSession.mappingConnectionId); return conn ? <div className="interactive-binding-list">{conn.rules.map(rule => <div className={`interactive-binding-row${rule.interactiveEnabled === false ? " disabled" : ""}`} key={rule.id}><div><b>{rule.interactiveLabel || rule.targetPath}</b><small>{rule.sourcePath} → {rule.targetPath}</small></div><span className="interactive-type-label">{rule.interactiveComponent || "Card"}</span><span className={`status-chip ${rule.interactiveEnabled === false ? "failure" : "success"}`}>{rule.interactiveEnabled === false ? "Hidden" : "Visible"}</span><span className="interactive-selected-value">{selectedInteractiveValues[rule.id] !== undefined ? `Selected: ${String(selectedInteractiveValues[rule.id])}` : "No value selected"}</span></div>)}</div> : <div className="empty-response">Choose a valid Mapping connection.</div>; })()}
                  <div className="interactive-designer-footer"><span>Session settings and selections are saved in this browser's local storage in this build.</span><button className="primary" onClick={() => { try { localStorage.setItem("aiapistudio.interactiveSessions", JSON.stringify(interactiveSessions)); setNotice("Interactive session saved locally and linked to its Mapping connection."); } catch (e) { setError(`Could not save session: ${String(e)}`); } }}>Save Session</button></div>
                </> : <div className="empty-response"><b>No session selected</b><span>Select a session or create a mapping connection first.</span></div>}
              </section>
            </div>
          )}

          {/* ── MAPPING WORKBENCH & CONNECTIONS FLOW ─────────────────── */}
          {page === "Mapping" && (
            <div className="mapping-workbench">
              {/* Left Column: API Connections Pipeline List */}
              <div className="mapping-sidebar">
                <div className="mapping-sidebar-header">
                  <span className="mapping-sidebar-title">API Connections</span>
                  <button
                    style={{ padding: "4px 8px", fontSize: 11 }}
                    onClick={() => {
                      const newId = `conn-${Date.now()}`;
                      const newConn: MappingConnection = {
                        id: newId,
                        name: `New Connection ${connections.length + 1}`,
                        sourceName: "Source API Step",
                        targetName: "Target API Step",
                        sampleSourceJson: '{\n  "data": {\n    "id": "123"\n  }\n}',
                        rules: [
                          { id: `r-${Date.now()}`, sourcePath: "$.data.id", targetPath: "targetId", transformation: "Direct Copy", required: true }
                        ]
                      };
                      const updated = [...connections, newConn];
                      saveConnections(updated);
                      setActiveConnId(newId);
                      setNotice("Created new API mapping connection.");
                    }}
                  >
                    ＋ Add
                  </button>
                </div>

                <div className="mapping-flow-list">
                  {connections.map(c => (
                    <div
                      key={c.id}
                      className={`mapping-flow-item${c.id === activeConn?.id ? " active" : ""}`}
                      onClick={() => setActiveConnId(c.id)}
                    >
                      <div className="mapping-flow-badge">Flow Step</div>
                      <div className="mapping-flow-label">{c.name}</div>
                      <div className="mapping-flow-meta">
                        <span>{c.rules.length} rules</span>
                        <span>{c.sourceName.split(" ")[0]} ➔ {c.targetName.split(" ")[0]}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Integration Context Box */}
                <div style={{ marginTop: "auto", padding: "12px", background: "var(--bg-input)", borderRadius: "8px", border: "1px solid var(--border)", fontSize: "11px", color: "var(--text-muted)" }}>
                  <b style={{ color: "var(--text-primary)", display: "block", marginBottom: 4 }}>Workspace Pipeline</b>
                  Availability ➔ Pricing ➔ SSR ➔ Booking. Chains data across requests.
                </div>
              </div>

              {/* Right Column: Connection Visual Flow, Rules Table & Execution Test */}
              <section className="panel" style={{ minWidth: 0 }}>
                {activeConn ? (
                  <>
                    <div className="panel-heading" style={{ marginBottom: 14 }}>
                      <div>
                        <h2>{activeConn.name}</h2>
                        <p className="muted" style={{ margin: "4px 0 0" }}>
                          Transfer values from <b>{activeConn.sourceName}</b> into <b>{activeConn.targetName}</b>.
                        </p>
                      </div>
                      <div className="button-group">
                        <button
                          onClick={() => {
                            const newName = window.prompt("Rename this connection:", activeConn.name);
                            if (newName && newName.trim()) {
                              const updated = connections.map(c => c.id === activeConn.id ? { ...c, name: newName.trim() } : c);
                              saveConnections(updated);
                            }
                          }}
                        >
                          ✎ Rename
                        </button>
                        {connections.length > 1 && (
                          <button
                            onClick={() => {
                              if (window.confirm(`Delete connection '${activeConn.name}'?`)) {
                                const updated = connections.filter(c => c.id !== activeConn.id);
                                saveConnections(updated);
                                setActiveConnId(updated[0]?.id);
                                setNotice("Connection removed.");
                              }
                            }}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Visual API Connector Banner */}
                    <div className="mapping-pipeline-banner">
                      <div className="mapping-pipeline-node">
                        <span className="mapping-pipeline-title">API 1 (Source Step)</span>
                        <span className="mapping-pipeline-value">{activeConn.sourceName}</span>
                        <button
                          style={{ marginTop: 6, fontSize: 10, padding: "3px 8px", width: "fit-content" }}
                          onClick={() => {
                            setPickerRole("source");
                            setPickerModalOpen(true);
                          }}
                        >
                          🔗 Link Saved Request
                        </button>
                      </div>

                      <div className="mapping-pipeline-connector">
                        <div className="mapping-pulse-arrow">➔</div>
                        <span style={{ fontSize: 10, letterSpacing: 0.5 }}>TRANSFORM</span>
                      </div>

                      <div className="mapping-pipeline-node">
                        <span className="mapping-pipeline-title">API 2 (Target Step)</span>
                        <span className="mapping-pipeline-value">{activeConn.targetName}</span>
                        <button
                          style={{ marginTop: 6, fontSize: 10, padding: "3px 8px", width: "fit-content" }}
                          onClick={() => {
                            setPickerRole("target");
                            setPickerModalOpen(true);
                          }}
                        >
                          🔗 Link Target Request
                        </button>
                      </div>
                    </div>

                    {/* Mapping Rules Table */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 20 }}>
                      <div><h3 style={{ margin: 0 }}>Mapping Rules ({activeConn.rules.length})</h3><p className="muted" style={{ marginTop: 4, fontSize: 11 }}>Interactive Binding connects each rule to a field in this connection's Interactive Session.</p></div>
                      <div className="button-group"><button onClick={() => { const session = interactiveSessions.find(x => x.mappingConnectionId === activeConn.id); if (session) setActiveSessionId(session.id); setPage("Interactive Sessions"); }}>Open linked session →</button><button
                        className="primary"
                        style={{ padding: "6px 12px", fontSize: 11 }}
                        onClick={() => {
                          const newRule: MappingRuleItem = {
                            id: `r-${Date.now()}`,
                            sourcePath: "$.field",
                            targetPath: "targetProp",
                            transformation: "Direct Copy",
                            required: true,
                            interactiveEnabled: true,
                            interactiveLabel: "New interactive field",
                            interactiveComponent: "Card"
                          };
                          const updated = connections.map(c => c.id === activeConn.id ? { ...c, rules: [...c.rules, newRule] } : c);
                          saveConnections(updated);
                        }}
                      >
                        ＋ Add Rule
                      </button></div>
                    </div>

                    <table className="mapping-rules-table">
                      <thead>
                        <tr>
                          <th style={{ width: "28%" }}>Source Path</th>
                          <th style={{ width: "28%" }}>Target Path</th>
                          <th style={{ width: "24%" }}>Transformation</th>
                          <th style={{ width: "10%", textAlign: "center" }}>Required</th>
                          <th style={{ width: "24%" }}>Interactive Binding / Rule</th>
                          <th style={{ width: "6%", textAlign: "center" }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeConn.rules.map((rule, idx) => (
                          <tr key={rule.id} className="mapping-rule-row">
                            <td>
                              <input
                                value={rule.sourcePath}
                                placeholder="$.field.name"
                                onChange={e => {
                                  const val = e.target.value;
                                  const updatedRules = activeConn.rules.map((r, i) => i === idx ? { ...r, sourcePath: val } : r);
                                  saveConnections(connections.map(c => c.id === activeConn.id ? { ...c, rules: updatedRules } : c));
                                }}
                              />
                            </td>
                            <td>
                              <input
                                value={rule.targetPath}
                                placeholder="targetField"
                                onChange={e => {
                                  const val = e.target.value;
                                  const updatedRules = activeConn.rules.map((r, i) => i === idx ? { ...r, targetPath: val } : r);
                                  saveConnections(connections.map(c => c.id === activeConn.id ? { ...c, rules: updatedRules } : c));
                                }}
                              />
                            </td>
                            <td>
                              <select
                                value={rule.transformation}
                                onChange={e => {
                                  const val = e.target.value as TransformationType;
                                  const updatedRules = activeConn.rules.map((r, i) => i === idx ? { ...r, transformation: val } : r);
                                  saveConnections(connections.map(c => c.id === activeConn.id ? { ...c, rules: updatedRules } : c));
                                }}
                              >
                                <option value="Direct Copy">Direct Copy</option>
                                <option value="String">String</option>
                                <option value="Integer">Integer</option>
                                <option value="Decimal">Decimal</option>
                                <option value="Boolean">Boolean</option>
                                <option value="Uppercase">Uppercase</option>
                                <option value="Lowercase">Lowercase</option>
                                <option value="Date Formatting">Date Formatting</option>
                                <option value="Concatenation">Concatenation</option>
                              </select>
                            </td>
                            <td style={{ textAlign: "center" }}>
                              <input
                                type="checkbox"
                                checked={rule.required}
                                onChange={e => {
                                  const val = e.target.checked;
                                  const updatedRules = activeConn.rules.map((r, i) => i === idx ? { ...r, required: val } : r);
                                  saveConnections(connections.map(c => c.id === activeConn.id ? { ...c, rules: updatedRules } : c));
                                }}
                              />
                            </td>
                            <td className="mapping-interactive-binding-cell">
                              <label className="mapping-binding-toggle"><input type="checkbox" checked={rule.interactiveEnabled !== false} onChange={e => { const updatedRules = activeConn.rules.map((r, i) => i === idx ? { ...r, interactiveEnabled: e.target.checked } : r); saveConnections(connections.map(c => c.id === activeConn.id ? { ...c, rules: updatedRules } : c)); }} /> Show in Interactive</label>
                              <input value={rule.interactiveLabel || rule.targetPath} aria-label="Interactive display label" placeholder="Display label" onChange={e => { const updatedRules = activeConn.rules.map((r, i) => i === idx ? { ...r, interactiveLabel: e.target.value } : r); saveConnections(connections.map(c => c.id === activeConn.id ? { ...c, rules: updatedRules } : c)); }} />
                              <select aria-label="Interactive component type" value={rule.interactiveComponent || "Card"} onChange={e => { const updatedRules = activeConn.rules.map((r, i) => i === idx ? { ...r, interactiveComponent: e.target.value as InteractiveComponentType } : r); saveConnections(connections.map(c => c.id === activeConn.id ? { ...c, rules: updatedRules } : c)); }}><option>Card</option><option>Table Row</option><option>Form Field</option><option>Dropdown Option</option><option>Selection Button</option></select>
                              {selectedInteractiveValues[rule.id] !== undefined && <small className="mapping-selected-value">Selected: {String(selectedInteractiveValues[rule.id])}</small>}
                            </td>
                            <td style={{ textAlign: "center" }}>
                              <button
                                style={{ padding: "4px 8px", color: "var(--text-chip-fail)" }}
                                onClick={() => {
                                  const updatedRules = activeConn.rules.filter((_, i) => i !== idx);
                                  saveConnections(connections.map(c => c.id === activeConn.id ? { ...c, rules: updatedRules } : c));
                                }}
                              >
                                ×
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {/* Test & Simulation Panel */}
                    <div style={{ marginTop: 24, borderTop: "1px solid var(--border)", paddingTop: 18 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                        <h3 style={{ margin: 0 }}>Mapping Engine Test Bench</h3>
                        <div style={{ display: "flex", gap: 8 }}>
                          {response?.body && (
                            <button
                              style={{ fontSize: 11, padding: "5px 10px" }}
                              onClick={() => {
                                setMappingTestInput(response.body);
                                setNotice("Loaded last executed API response into Test Bench.");
                              }}
                            >
                              📥 Load Last API Response
                            </button>
                          )}
                          <button
                            className="primary"
                            style={{ fontSize: 11, padding: "5px 12px" }}
                            onClick={() => void doMapping()}
                          >
                            ⚡ Test Engine Run
                          </button>
                        </div>
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                        <div>
                          <label style={{ margin: "0 0 6px" }}>Source Payload JSON (Input)</label>
                          <textarea
                            className="code-input"
                            style={{ minHeight: 170 }}
                            value={mappingTestInput}
                            onChange={e => {
                              const val = e.target.value;
                              setMappingTestInput(val);
                              // persist as connection sample
                              saveConnections(connections.map(c => c.id === activeConn.id ? { ...c, sampleSourceJson: val } : c));
                            }}
                          />
                        </div>

                        <div>
                          <label style={{ margin: "0 0 6px" }}>Target Transformed Payload (Output)</label>
                          <pre className="response-code" style={{ minHeight: 170, maxHeight: 220, margin: 0 }}>
                            {mappingResult || "// Click 'Test Engine Run' to generate output payload..."}
                          </pre>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="empty-response">
                    <b>No Connection Selected</b>
                    <span>Select or create an API mapping connection from the left sidebar.</span>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ── REQUEST PICKER MODAL (Grouped by Collection) ───────────── */}
          {pickerModalOpen && (
            <div className="modal-overlay" onClick={() => setPickerModalOpen(false)}>
              <div className="modal-card" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                  <h3>Link {pickerRole === "source" ? "Source (API 1)" : "Target (API 2)"} Request</h3>
                  <button onClick={() => setPickerModalOpen(false)}>×</button>
                </div>
                <div className="modal-body">
                  <p className="muted" style={{ margin: 0 }}>
                    Select an API request from your saved workspace collections to bind to this mapping step.
                  </p>

                  {requests.length === 0 ? (
                    <p className="muted">No saved requests available in workspace. Create one in the Request Builder first.</p>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                      {/* Group by collection */}
                      {collections.length > 0 && collections.map((col: any) => {
                        const colReqs = requests.filter((r: any) => r.apiCollectionId === col.id);
                        if (colReqs.length === 0) return null;
                        return (
                          <div key={col.id} className="req-picker-collection">
                            <div className="req-picker-collection-title">
                              <span>▤</span> {col.name}
                            </div>
                            {colReqs.map((r: any) => (
                              <div
                                key={r.id}
                                className="req-picker-item"
                                onClick={() => {
                                  if (activeConn) {
                                    const updated = connections.map(c => {
                                      if (c.id === activeConn.id) {
                                        return pickerRole === "source"
                                          ? { ...c, sourceName: r.name, sourceRequestId: r.id }
                                          : { ...c, targetName: r.name, targetRequestId: r.id };
                                      }
                                      return c;
                                    });
                                    saveConnections(updated);
                                    setNotice(`Bound ${r.name} to ${pickerRole === "source" ? "Source" : "Target"} step.`);
                                  }
                                  setPickerModalOpen(false);
                                }}
                              >
                                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                  <span className={`method ${String(r.method).toLowerCase()}`}>{r.method}</span>
                                  <b>{r.name}</b>
                                </div>
                                <small style={{ color: "var(--text-muted)" }}>{r.url}</small>
                              </div>
                            ))}
                          </div>
                        );
                      })}

                      {/* Unassigned requests */}
                      <div className="req-picker-collection">
                        <div className="req-picker-collection-title">
                          <span>◇</span> All Workspace Requests
                        </div>
                        {requests.map((r: any) => (
                          <div
                            key={r.id}
                            className="req-picker-item"
                            onClick={() => {
                              if (activeConn) {
                                const updated = connections.map(c => {
                                  if (c.id === activeConn.id) {
                                    return pickerRole === "source"
                                      ? { ...c, sourceName: r.name, sourceRequestId: r.id }
                                      : { ...c, targetName: r.name, targetRequestId: r.id };
                                  }
                                  return c;
                                });
                                saveConnections(updated);
                                setNotice(`Bound ${r.name} to ${pickerRole === "source" ? "Source" : "Target"} step.`);
                              }
                              setPickerModalOpen(false);
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <span className={`method ${String(r.method).toLowerCase()}`}>{r.method}</span>
                              <b>{r.name}</b>
                            </div>
                            <small style={{ color: "var(--text-muted)" }}>{r.url}</small>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="modal-footer">
                  <button onClick={() => setPickerModalOpen(false)}>Cancel</button>
                </div>
              </div>
            </div>
          )}

          {/* ── DOCUMENTATION ────────────────────────────────────────── */}
          {page === "Documentation" && (
            <div className="panel full-panel">
              <h2>API Documentation</h2>
              <p style={{ marginTop: 8 }}>The backend currently enables Swagger/OpenAPI for its implemented routes. Open the Swagger UI while the API is running.</p>
              <a href={`${apiBase}/swagger`} target="_blank" rel="noreferrer" style={{ display: "inline-block", margin: "12px 0" }}>Open backend Swagger UI ↗</a>
              <h3>Current integration routes</h3>
              <ul className="endpoint-list">
                {["GET /api/requests", "POST /api/requests", "PUT /api/requests/{id}", "DELETE /api/requests/{id}", "POST /api/execution/request", "POST /api/execution/interactive", "POST /api/mappings/apply", "POST /api/ai/generate-request", "POST /api/ai/analyze-error", "GET /api/projects"].map(x => (
                  <li key={x}><code>{x}</code></li>
                ))}
              </ul>
            </div>
          )}

          {/* ── IMPORT & EXPORT ──────────────────────────────────────── */}
          {page === "Import & Export" && (
            <section className="panel full-panel">
              <div className="panel-heading">
                <div>
                  <h2>Import API definitions</h2>
                  <p className="muted" style={{ marginTop: 4 }}>Import a cURL command or the first operation from an OpenAPI JSON document into the request builder.</p>
                </div>
              </div>
              <div className="tabs">
                {(["curl", "openapi"] as const).map(k => (
                  <button key={k} className={importKind === k ? "selected" : ""} onClick={() => { setImportKind(k); setImportMessage(""); }}>
                    {k === "curl" ? "cURL command" : "OpenAPI JSON"}
                  </button>
                ))}
              </div>
              <label>{importKind === "curl" ? "Paste cURL command" : "Paste OpenAPI 3.x / Swagger JSON"}</label>
              <textarea
                className="assistant-input code-input"
                value={importText}
                onChange={e => setImportText(e.target.value)}
                placeholder={importKind === "curl"
                  ? 'curl -X GET "https://api.example.com/items?limit=10" -H "Accept: application/json"'
                  : '{ "openapi": "3.0.0", "servers": [{"url":"https://api.example.com"}], "paths": {"/items": {"get": {"summary":"List items"}}} }'}
              />
              <button className="primary" onClick={() => importKind === "curl" ? importCurl() : importOpenApi()}>
                Import into Request Builder
              </button>
              {importMessage && (
                <p className={importMessage.toLowerCase().includes("failed") || importMessage.startsWith("Error") ? "error" : "notice"} style={{ marginTop: 12 }}>
                  {importMessage}
                </p>
              )}
              <h3>Important</h3>
              <p className="muted">Import does not execute requests automatically. Review the URL, credentials, parameters and body before sending. This initial importer supports cURL and OpenAPI JSON; OpenAPI YAML, multi-operation collection generation, and import persistence are future enhancements.</p>
            </section>
          )}

          {/* ── AI ASSISTANT ─────────────────────────────────────────── */}
          {page === "AI Assistant" && (
            <section className="panel full-panel">
              <div className="assistant-hero">
                <div className="ai-spark">✦</div>
                <div>
                  <h2>AI Assistant</h2>
                  <p>Generate request definitions or ask for API troubleshooting guidance.</p>
                </div>
              </div>
              <label>What do you want to build?</label>
              <textarea
                className="assistant-input"
                value={aiPrompt}
                onChange={e => setAiPrompt(e.target.value)}
                placeholder="e.g. Generate a GET request for a flight availability API. Include origin, destination, departure date, and passenger count."
              />
              <button className="primary" disabled={busy || !aiPrompt.trim()} onClick={() => void generate()}>
                {busy ? <><span className="spinner" />Generating…</> : "✦ Generate with AI"}
              </button>
              {aiResult && <>
                <h3>AI output</h3>
                <pre className="response-code">{aiResult}</pre>
                <button
                  style={{ marginTop: 10 }}
                  onClick={() => {
                    setDraft(d => ({ ...d, name: "AI generated request", ...tryParseRequest(aiResult) }));
                    setPage("Requests"); setSelectedId(undefined);
                    setNotice("AI output copied into the request builder. Review before sending.");
                  }}
                >
                  Use output in Request Builder
                </button>
              </>}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

// ─── Helper components ────────────────────────────────────────────────────────
function ResourcePage({ title, description, items, nameKey, children, onRefresh }: {
  title: string; description: string; items: any[];
  nameKey: string; children: any; onRefresh: () => Promise<void>;
}) {
  return (
    <section className="panel full-panel">
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          <p className="muted" style={{ marginTop: 4 }}>{description}</p>
        </div>
        <button onClick={() => void onRefresh()}>↻ Refresh</button>
      </div>
      <div className="resource-form">{children}</div>
      <h3>Existing {title}</h3>
      {items.length ? (
        <div className="resource-list">
          {items.map((x: any) => (
            <div className="resource-row" key={x.id || x.name}>
              <span className="resource-icon">▤</span>
              <div>
                <b>{x[nameKey] || "Unnamed"}</b>
                <small>{x.id || "No ID returned"}</small>
              </div>
              <span className="resource-tag">Backend</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-resource">
          No records loaded. If the backend reports 404, that route is not implemented or the API has not been updated.
        </div>
      )}
    </section>
  );
}

// ─── Utilities ────────────────────────────────────────────────────────────────
function parseJson(s: string) {
  try { return JSON.parse(s || "{}"); } catch { return s; }
}

function tryParseRequest(s: string): Partial<ApiRequest> {
  try {
    const x = JSON.parse(s);
    return {
      method: x.method || "GET",
      url: x.url || "",
      headersJson: JSON.stringify(x.headers || {}, null, 2),
      queryJson: JSON.stringify(x.query || {}, null, 2),
      body: typeof x.body === "string" ? x.body : JSON.stringify(x.body || {}, null, 2),
    };
  } catch { return {}; }
}
