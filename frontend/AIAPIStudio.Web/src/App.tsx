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
  collectionId?: string;
  layout: "Cards" | "Table" | "Form";
  apiSteps?: InteractiveApiStep[];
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

type InteractiveApiStep = {
  id: string;
  apiName: "Availability" | "Pricing" | "SSR / Baggage" | "Booking" | "Custom API";
  request: ApiRequest;
  responseBody: string;
  responseStatus?: number;
  error?: string;
  loading?: boolean;
  enabled?: boolean;
  curlEnabled?: boolean;
};

const sampleApiRequests: Record<InteractiveApiStep["apiName"], ApiRequest> = {
  "Availability": { name: "Flight Availability Sample", method: "POST", url: "https://your-api-host.example/availability", headersJson: '{\n  "Content-Type": "application/json",\n  "Accept": "application/json"\n}', queryJson: "{}", bodyContentType: "application/json", body: JSON.stringify({ origin: "DXB", destination: "COK", departureDate: "2026-11-15", adults: 1 }, null, 2), interactiveEnabled: true },
  "Pricing": { name: "Flight Pricing Sample", method: "POST", url: "https://your-api-host.example/pricing", headersJson: '{\n  "Content-Type": "application/json",\n  "Accept": "application/json"\n}', queryJson: "{}", bodyContentType: "application/json", body: JSON.stringify({ flightId: "{{selectedFlight.id}}", offerId: "{{selectedFlight.offerId}}", origin: "{{selectedFlight.origin}}", destination: "{{selectedFlight.destination}}", adults: 1 }, null, 2), interactiveEnabled: true },
  "SSR / Baggage": { name: "SSR and Baggage Sample", method: "POST", url: "https://your-api-host.example/ssr", headersJson: '{\n  "Content-Type": "application/json",\n  "Accept": "application/json"\n}', queryJson: "{}", bodyContentType: "application/json", body: JSON.stringify({ offerId: "{{steps.Pricing.body.offerId}}", flightId: "{{selectedFlight.id}}", passengerCount: 1 }, null, 2), interactiveEnabled: true },
  "Booking": { name: "Flight Booking Sample", method: "POST", url: "https://your-api-host.example/booking", headersJson: '{\n  "Content-Type": "application/json",\n  "Accept": "application/json"\n}', queryJson: "{}", bodyContentType: "application/json", body: JSON.stringify({ offerId: "{{steps.Pricing.body.offerId}}", flightId: "{{selectedFlight.id}}", passenger: { firstName: "{{passenger.firstName}}", lastName: "{{passenger.lastName}}" } }, null, 2), interactiveEnabled: true },
  "Custom API": { name: "Custom API Request", method: "POST", url: "https://your-api-host.example/endpoint", headersJson: '{\n  "Content-Type": "application/json",\n  "Accept": "application/json"\n}', queryJson: "{}", bodyContentType: "application/json", body: "{}", interactiveEnabled: true }
};

const initialInteractiveSteps: InteractiveApiStep[] = [
  { id: "step-availability", apiName: "Availability", request: { ...sampleApiRequests.Availability }, responseBody: "", enabled: true, curlEnabled: false },
  { id: "step-pricing", apiName: "Pricing", request: { ...sampleApiRequests.Pricing }, responseBody: "", enabled: true, curlEnabled: false },
  { id: "step-ssr", apiName: "SSR / Baggage", request: { ...sampleApiRequests["SSR / Baggage"] }, responseBody: "", enabled: true, curlEnabled: false },
  { id: "step-booking", apiName: "Booking", request: { ...sampleApiRequests.Booking }, responseBody: "", enabled: true, curlEnabled: false }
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
  const [interactiveSteps, setInteractiveSteps] = useState<InteractiveApiStep[]>(() => {
    try { const saved = localStorage.getItem("aiapistudio.interactiveApiSteps"); return saved ? JSON.parse(saved) : initialInteractiveSteps; }
    catch { return initialInteractiveSteps; }
  });
  const [activeRuntimeStepId, setActiveRuntimeStepId] = useState("step-availability");
  const [selectedRuntimeValues, setSelectedRuntimeValues] = useState<Record<string, any>>(() => {
    try { return JSON.parse(localStorage.getItem("aiapistudio.runtimeValues") || "{}"); } catch { return {}; }
  });
  const [runtimeViewMode, setRuntimeViewMode] = useState<"Interactive" | "Classic JSON">("Interactive");
  const [runtimeRequestToLoad, setRuntimeRequestToLoad] = useState("");
  const [sessionCurlText, setSessionCurlText] = useState("");
  const [runtimeRunning, setRuntimeRunning] = useState(false);
  const [runtimeStopped, setRuntimeStopped] = useState(false);
  const runtimeAbortRef = useRef<AbortController | null>(null);
  const runtimeAbortByStepRef = useRef<Record<string, AbortController>>({});
  const [runtimeRequestTab, setRuntimeRequestTab] = useState<"Params" | "Authorization" | "Headers" | "Body" | "Scripts" | "Settings">("Params");
  const [runtimeAuth, setRuntimeAuth] = useState<Record<string, { type: string; token: string; apiKeyName: string; apiKeyValue: string; apiKeyLocation: string; username: string; password: string }>>(() => { try { return JSON.parse(localStorage.getItem("aiapistudio.runtimeAuth") || "{}"); } catch { return {}; } });
  const [runtimeCollectionId, setRuntimeCollectionId] = useState("");
  const [editingSampleMapping, setEditingSampleMapping] = useState(false);
  const [sampleMappingDraft, setSampleMappingDraft] = useState("");
  const [dynamicTokenToInsert, setDynamicTokenToInsert] = useState("{{selectedFlight.id}}");
  const runtimeBodyRef = useRef<HTMLTextAreaElement>(null);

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

  useEffect(() => {
    try {
      localStorage.setItem("aiapistudio.interactiveApiSteps", JSON.stringify(interactiveSteps));
      localStorage.setItem("aiapistudio.runtimeValues", JSON.stringify(selectedRuntimeValues));
      localStorage.setItem("aiapistudio.runtimeAuth", JSON.stringify(runtimeAuth));
    } catch { /* browser storage may be disabled or full */ }
  }, [interactiveSteps, selectedRuntimeValues, runtimeAuth]);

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
      const existingIds = new Set(connections.map(c => c.id));
      const filtered = current.filter(x => existingIds.has(x.mappingConnectionId));
      if (filtered.length !== current.length) {
        try { localStorage.setItem("aiapistudio.interactiveSessions", JSON.stringify(filtered)); } catch { /* browser storage is optional */ }
        return filtered;
      }
      return current;
    });
  }, [connections]);

  useEffect(() => {
    try { localStorage.setItem("aiapistudio.interactiveSessions", JSON.stringify(interactiveSessions)); } catch { /* browser storage is optional */ }
  }, [interactiveSessions]);

  useEffect(() => { try { localStorage.setItem("aiapistudio.runtimeAuth", JSON.stringify(runtimeAuth)); } catch { /* optional */ } }, [runtimeAuth]);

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

  function updateRuntimeStep(stepId: string, updater: (step: InteractiveApiStep) => InteractiveApiStep) {
    setInteractiveSteps(prev => prev.map(step => step.id === stepId ? updater(step) : step));
  }

  function runtimeContext(overrides: Record<string, any> = {}) {
    const stepBodies: Record<string, any> = {};
    interactiveSteps.forEach(step => {
      let body: any = step.responseBody;
      try { body = JSON.parse(step.responseBody || "{}"); } catch { /* keep text */ }
      const key = step.apiName.split(" ")[0].replace(/[^a-zA-Z0-9_]/g, "");
      stepBodies[key] = { body, status: step.responseStatus };
    });
    return { ...selectedRuntimeValues, ...overrides, steps: stepBodies };
  }

  function resolveRuntimeTokens(value: string, context: Record<string, any>) {
    return value.replace(/{{\s*([^}]+?)\s*}}/g, (_match, path: string) => {
      const result = extractPath(context, path.trim());
      return result === undefined || result === null ? "" : typeof result === "object" ? JSON.stringify(result) : String(result);
    });
  }

  async function runInteractiveApiStep(stepId: string, contextOverride?: Record<string, any>, autoContinue = false, requestOverride?: ApiRequest) {
    const stepIndex = interactiveSteps.findIndex(s => s.id === stepId);
    const step = interactiveSteps[stepIndex];
    if (!step) return;
    if (step.enabled === false) { setNotice(`${step.apiName} is disabled and was skipped.`); return; }
    const context = runtimeContext(contextOverride || {});
    updateRuntimeStep(stepId, current => ({ ...current, loading: true, error: undefined }));
    setActiveRuntimeStepId(stepId);
    setError("");
    try {
      const req = requestOverride || step.request;
      const urlText = resolveRuntimeTokens(req.url, context);
      const url = new URL(urlText);
      let headers: Record<string, any> = {};
      let query: Record<string, any> = {};
      try { headers = JSON.parse(resolveRuntimeTokens(req.headersJson || "{}", context)); } catch { throw new Error(`${step.apiName}: Headers must be valid JSON after resolving dynamic values.`); }
      const auth = runtimeAuth[stepId];
      if (auth?.type === "bearer" && auth.token) headers.Authorization = `Bearer ${resolveRuntimeTokens(auth.token, context)}`;
      else if (auth?.type === "basic") headers.Authorization = `Basic ${btoa(`${auth.username || ""}:${auth.password || ""}`)}`;
      else if (auth?.type === "apiKey" && auth.apiKeyName && auth.apiKeyLocation === "header") headers[auth.apiKeyName] = resolveRuntimeTokens(auth.apiKeyValue || "", context);
      try { query = JSON.parse(resolveRuntimeTokens(req.queryJson || "{}", context)); } catch { throw new Error(`${step.apiName}: Query parameters must be valid JSON after resolving dynamic values.`); }
      if (auth?.type === "apiKey" && auth.apiKeyName && auth.apiKeyLocation === "query") query[auth.apiKeyName] = resolveRuntimeTokens(auth.apiKeyValue || "", context);
      Object.entries(query).forEach(([key, value]) => { if (value !== undefined && value !== null && String(value) !== "") url.searchParams.set(key, String(value)); });
      const body = resolveRuntimeTokens(req.body || "", context);
      if (body.trim()) { try { JSON.parse(body); } catch { throw new Error(`${step.apiName}: Request body must be valid JSON after resolving dynamic values. Check the {{dynamic.tokens}}.`); } }
      const controller = new AbortController();
      runtimeAbortRef.current = controller;
      runtimeAbortByStepRef.current[stepId] = controller;
      const result = await execute({ ...req, url: url.toString(), headersJson: JSON.stringify(headers), queryJson: JSON.stringify(query), body }, controller.signal);
      if (runtimeStopped || controller.signal.aborted) return;
      const responseBody = typeof result?.body === "string" ? result.body : JSON.stringify(result?.body ?? result, null, 2);
      updateRuntimeStep(stepId, current => ({ ...current, loading: false, responseBody, responseStatus: result?.statusCode ?? result?.status, error: undefined }));
      setNotice(`${step.apiName} completed${result?.statusCode ? ` (HTTP ${result.statusCode})` : ""}.`);
      if (autoContinue && stepIndex >= 0 && stepIndex < interactiveSteps.length - 1) {
        const next = interactiveSteps[stepIndex + 1];
        await runInteractiveApiStep(next.id, contextOverride, false);
      }
    } catch (e) {
      const controller = runtimeAbortByStepRef.current[stepId];
      const aborted = controller?.signal.aborted || (e instanceof DOMException && e.name === "AbortError") || String(e).toLowerCase().includes("abort");
      if (aborted || runtimeStopped) {
        updateRuntimeStep(stepId, current => ({ ...current, loading: false }));
        setNotice(`${step.apiName} request stopped.`);
      } else {
        const message = String(e);
        updateRuntimeStep(stepId, current => ({ ...current, loading: false, error: message }));
        setError(message);
      }
    } finally {
      const finishedController = runtimeAbortByStepRef.current[stepId];
      delete runtimeAbortByStepRef.current[stepId];
      if (runtimeAbortRef.current === finishedController) runtimeAbortRef.current = null;
    }
  }

  function selectInteractiveResult(stepId: string, item: any, index: number) {
    const step = interactiveSteps.find(s => s.id === stepId);
    if (!step) return;
    const variableName = step.apiName === "Availability" || step.apiName === "Custom API" ? "selectedFlight" : step.apiName === "Pricing" ? "selectedPrice" : "selectedItem";
    const nextContext = { ...selectedRuntimeValues, [variableName]: item, selectedItem: item, selectedIndex: index };
    setSelectedRuntimeValues(nextContext);
    const idx = interactiveSteps.findIndex(s => s.id === stepId);
    const next = interactiveSteps.slice(idx + 1).find(candidate => candidate.enabled !== false);
    let nextRequest = next?.request;
    const mappedValues: Record<string, any> = {};
    if (activeConn) {
      activeConn.rules.forEach(rule => {
        const cleanPath = rule.sourcePath.replace(/^\$\.?/, "");
        let raw = extractPath(item, rule.sourcePath);
        if (raw === undefined && cleanPath.includes(".")) raw = extractPath(item, cleanPath.split(".").slice(1).join("."));
        if (raw === undefined && cleanPath.includes(".")) raw = extractPath(item, cleanPath.split(".").pop() || "");
        if (raw !== undefined) {
          const transformed = evaluateTransformation(raw, rule.transformation);
          mappedValues[rule.targetPath] = transformed;
          setSelectedInteractiveValues(prev => ({ ...prev, [rule.id]: transformed }));
        }
      });
      if (next && Object.keys(mappedValues).length) {
        try {
          const targetBody = JSON.parse(next.request.body || "{}");
          Object.entries(mappedValues).forEach(([path, value]) => setByPath(targetBody, path, value));
          nextRequest = { ...next.request, body: JSON.stringify(targetBody, null, 2) };
          updateRuntimeStep(next.id, current => ({ ...current, request: nextRequest! }));
        } catch { /* dynamic tokens remain available if the target body is not valid JSON yet */ }
      }
    }
    if (next && runtimeRunning && !runtimeStopped) {
      setNotice(`${step.apiName} selection saved. Mapping rules and dynamic values are being passed to ${next.apiName}…`);
      const targetContext = { ...nextContext };
      Object.entries(mappedValues).forEach(([path, value]) => setByPath(targetContext, path, value));
      void runInteractiveApiStep(next.id, targetContext, false, nextRequest);
    } else if (next) {
      setNotice(`${step.apiName} selection saved. Select Send request on ${next.apiName} to continue manually, or Start workflow to enable step-to-step execution.`);
    } else {
      setNotice(`${step.apiName} selection saved. This is the final configured API step.`);
    }
  }

  function resetInteractiveSession() {
    setSelectedRuntimeValues({});
    setSelectedInteractiveValues({});
    setInteractiveSteps(prev => prev.map(step => ({ ...step, responseBody: "", responseStatus: undefined, error: undefined, loading: false })));
    try {
      localStorage.removeItem("aiapistudio.runtimeValues");
      localStorage.removeItem("aiapistudio.interactiveSelections");
    } catch { /* storage may be disabled */ }
    setNotice(`Runtime state reset for ${activeSession?.name || "the active session"}. Request definitions were preserved.`);
  }

  function createInteractiveSession() {
    const conn = activeConn || connections[0];
    const created: InteractiveSessionConfig = {
      id: `session-${Date.now()}`, name: `New Interactive Session ${interactiveSessions.length + 1}`,
      description: "Interactive API session", mappingConnectionId: conn?.id || "", layout: "Cards",
      collectionId: collections[0]?.id, apiSteps: interactiveSteps.map(step => ({ ...step, responseBody: "", responseStatus: undefined, error: undefined, loading: false }))
    };
    setInteractiveSessions(prev => [...prev, created]);
    setActiveSessionId(created.id);
    if (conn) setActiveConnId(conn.id);
    setNotice("New session created. Configure it and choose Save Session.");
  }

  function deleteActiveSession() {
    if (!activeSession) return;
    if (!window.confirm(`Delete session '${activeSession.name}'? This cannot be undone.`)) return;
    const remaining = interactiveSessions.filter(x => x.id !== activeSession.id);
    setInteractiveSessions(remaining);
    setActiveSessionId(remaining[0]?.id || "");
    try { localStorage.setItem("aiapistudio.interactiveSessions", JSON.stringify(remaining)); } catch { /* browser storage is optional */ }
    setNotice("Interactive session deleted.");
  }

  function importCurlIntoRuntime(stepId: string) {
    const original = importText;
    try {
      if (!/^\s*curl\s/i.test(sessionCurlText)) throw new Error("Paste a cURL command beginning with curl.");
      setImportText(sessionCurlText);
      // Parse the cURL command using the same parser as Import & Export, then copy the parsed request into this step.
      const raw = sessionCurlText.trim();
      const tokens = raw.match(/(?:[^\s"']+|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')+/g) || [];
      let method = "GET", url = "", body = "", headers: Record<string, string> = {};
      const unquote = (v: string) => v.replace(/^['"]|['"]$/g, "");
      for (let i = 1; i < tokens.length; i++) {
        const t = tokens[i];
        if (t === "-X" || t === "--request") { method = unquote(tokens[++i] || "GET").toUpperCase(); continue; }
        if (t === "-H" || t === "--header") { const h = unquote(tokens[++i] || ""); const at = h.indexOf(":"); if (at > 0) headers[h.slice(0, at).trim()] = h.slice(at + 1).trim(); continue; }
        if (["-d", "--data", "--data-raw", "--data-binary"].includes(t)) { body = unquote(tokens[++i] || ""); if (method === "GET") method = "POST"; continue; }
        if (t === "--url") { url = unquote(tokens[++i] || ""); continue; }
        if (!t.startsWith("-") && !url) url = unquote(t);
      }
      if (!url) throw new Error("Could not find a URL in the cURL command.");
      const parsed = new URL(url); const query: Record<string, string> = {};
      parsed.searchParams.forEach((v, k) => { query[k] = v; });
      updateRuntimeStep(stepId, current => ({ ...current, request: { ...current.request, name: `Imported ${method} request`, method, url: `${parsed.origin}${parsed.pathname}`, headersJson: JSON.stringify(headers, null, 2), queryJson: JSON.stringify(query, null, 2), body, bodyContentType: headers["Content-Type"] || "application/json" }, responseBody: "", responseStatus: undefined, error: undefined }));
      setNotice("cURL imported into the selected interactive API step. Review the endpoint and secrets before sending.");
      setSessionCurlText("");
    } catch (e) { setError(String(e)); }
    finally { setImportText(original); }
  }

  function addRuntimeStep() {
    const id = `step-${Date.now()}`;
    const apiName: InteractiveApiStep["apiName"] = "Custom API";
    setInteractiveSteps(prev => [...prev, { id, apiName, request: { ...sampleApiRequests[apiName] }, responseBody: "" }]);
    setActiveRuntimeStepId(id);
  }

  function loadRuntimeSample(stepId: string, apiName: InteractiveApiStep["apiName"]) {
    updateRuntimeStep(stepId, step => ({ ...step, apiName, request: { ...sampleApiRequests[apiName] }, responseBody: "", responseStatus: undefined, error: undefined }));
    setNotice(`${apiName} sample request loaded. Replace the example URL with your actual API endpoint before executing.`);
  }

  function loadSavedRequestIntoRuntimeStep(stepId: string, requestId: string) {
    const saved = requests.find(r => r.id === requestId);
    if (!saved) return;
    updateRuntimeStep(stepId, step => ({ ...step, apiName: step.apiName, request: { ...saved }, responseBody: "", responseStatus: undefined, error: undefined }));
    setNotice(`Loaded saved request '${saved.name}' into this API step.`);
  }

  function insertDynamicToken(token: string) {
    const step = interactiveSteps.find(s => s.id === activeRuntimeStepId);
    if (!step) return;
    const textarea = runtimeBodyRef.current;
    const body = step.request.body || "";
    const start = textarea?.selectionStart ?? body.length;
    const end = textarea?.selectionEnd ?? body.length;
    const nextBody = body.slice(0, start) + token + body.slice(end);
    updateRuntimeStep(step.id, current => ({ ...current, request: { ...current.request, body: nextBody } }));
    setDynamicTokenToInsert(token);
    requestAnimationFrame(() => { if (textarea) { textarea.focus(); textarea.setSelectionRange(start + token.length, start + token.length); } });
  }

  function getRuntimeCandidates(bodyText: string): any[] {
    try {
      const body = JSON.parse(bodyText || "{}");
      const queue: any[] = [body];
      while (queue.length) {
        const current = queue.shift();
        if (Array.isArray(current)) {
          const objects = current.filter(x => x !== null && typeof x === "object");
          if (objects.length) return objects;
          current.forEach(x => { if (x && typeof x === "object") queue.push(x); });
        } else if (current && typeof current === "object") {
          Object.values(current).forEach(v => { if (v && typeof v === "object") queue.push(v); });
        }
      }
      return [body];
    } catch { return []; }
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

  function startInteractiveRun(sessionId = activeSessionId) {
    const session = interactiveSessions.find(item => item.id === sessionId);
    if (!session) { setError("Select or save an interactive session before starting it."); return; }
    if (session.apiSteps?.length) setInteractiveSteps(session.apiSteps.map(step => ({ ...step, responseBody: "", responseStatus: undefined, error: undefined, loading: false })));
    setActiveSessionId(session.id);
    if (session.mappingConnectionId) setActiveConnId(session.mappingConnectionId);
    if (session.collectionId) setRuntimeCollectionId(session.collectionId);
    setSelectedRuntimeValues({}); setSelectedInteractiveValues({});
    setRuntimeStopped(false); setRuntimeRunning(true); setError("");
    const steps = session.apiSteps?.length ? session.apiSteps : interactiveSteps;
    const first = steps.find(step => step.enabled !== false);
    if (!first) { setRuntimeRunning(false); setError("This session has no enabled API steps."); return; }
    setNotice(`Started session “${session.name}”. Running ${first.apiName}.`);
    window.setTimeout(() => { setPage("Interactive Sessions"); void runInteractiveApiStep(first.id, {}, false, first.request); }, 0);
  }

  function stopInteractiveRun(stepId?: string) {
    setRuntimeStopped(true);
    setRuntimeRunning(false);
    if (stepId) {
      runtimeAbortByStepRef.current[stepId]?.abort();
      updateRuntimeStep(stepId, current => ({ ...current, loading: false }));
      setNotice(`Stop requested for ${interactiveSteps.find(step => step.id === stepId)?.apiName || "the API request"}.`);
      return;
    }
    Object.values(runtimeAbortByStepRef.current).forEach(controller => controller.abort());
    runtimeAbortRef.current?.abort();
    setInteractiveSteps(prev => prev.map(step => ({ ...step, loading: false })));
    setNotice("Interactive workflow stopped. Completed responses and saved request definitions were preserved.");
  }

  function runSavedInteractiveSession(sessionId: string) {
    const session = interactiveSessions.find(item => item.id === sessionId);
    if (!session) {
      setError("Select or save an interactive session before running it.");
      return;
    }
    setActiveSessionId(session.id);
    if (session.mappingConnectionId) setActiveConnId(session.mappingConnectionId);
    if (session.collectionId) setRuntimeCollectionId(session.collectionId);
    setError("");
    setNotice(`Running workspace opened for “${session.name}”. Start with the first API step, then select a response item to continue to the next step.`);
    window.setTimeout(() => document.querySelector(".interactive-runtime-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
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
            <div className="interactive-runtime-page">
              <section className="panel interactive-runtime-panel">
                <div className="panel-heading">
                  <div><h2>Interactive API Session</h2><p className="muted">Load each API request separately. Select a result to pass its values into the next API request automatically.</p></div>
                  <div className="button-group"><button onClick={resetInteractiveSession}>Reset session</button><button onClick={() => startInteractiveRun()}>▶ Start workflow</button><button onClick={stopInteractiveRun} disabled={!runtimeRunning}>■ Stop</button><button className="primary" onClick={addRuntimeStep}>＋ Add API step</button></div>
                </div>
                <div className="runtime-request-controls runtime-session-collection"><div><label>Active session</label><select value={activeSessionId || ""} onChange={e => { setActiveSessionId(e.target.value); const chosen = interactiveSessions.find(x => x.id === e.target.value); if (chosen?.mappingConnectionId) setActiveConnId(chosen.mappingConnectionId); }}><option value="">Select session…</option>{interactiveSessions.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div><div><label>Collection for this session</label><select value={activeSession?.collectionId || runtimeCollectionId} onChange={e => { setRuntimeCollectionId(e.target.value); if (activeSession) setInteractiveSessions(prev => prev.map(x => x.id === activeSession.id ? { ...x, collectionId: e.target.value || undefined } : x)); }}><option value="">No collection selected</option>{collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div><div><label>Manage collections</label><button className="runtime-full-button" onClick={() => setPage("Collections")}>Open Collections</button></div></div>
                <div className="runtime-token-help"><b>Dynamic values</b><span>Insert these tokens in URL, headers, query JSON or body JSON. Tokens are resolved immediately before each API call.</span><div className="runtime-token-list">{["{{selectedFlight.id}}", "{{selectedFlight.offerId}}", "{{selectedFlight.origin}}", "{{selectedFlight.destination}}", "{{selectedPrice.offerId}}", "{{steps.Availability.body.id}}", "{{steps.Pricing.body.offerId}}", "{{selectedIndex}}"].map(token => <button key={token} type="button" onClick={() => insertDynamicToken(token)} title="Insert at the current cursor in the active request body">{token}</button>)}</div><small>Tip: click inside the request body editor where the value should go, then click a token. Sample request bodies already contain common tokens.</small></div>
                <div className="runtime-curl-import"><label className="runtime-toggle-label"><input type="checkbox" checked={Boolean(interactiveSteps.find(s => s.id === activeRuntimeStepId)?.curlEnabled)} onChange={e => { const enabled = e.currentTarget.checked; updateRuntimeStep(activeRuntimeStepId, current => ({ ...current, curlEnabled: enabled })); setNotice(enabled ? "cURL import enabled for this API step. Save the session to retain this setting." : "cURL import disabled for this API step."); }} /> <span>Enable cURL import for this API step (optional)</span></label>{interactiveSteps.find(s => s.id === activeRuntimeStepId)?.curlEnabled && <><label>Import cURL into active API step</label><textarea rows={3} value={sessionCurlText} onChange={e => setSessionCurlText(e.target.value)} placeholder={`curl -X POST https://api.example.com/endpoint -H "Content-Type: application/json" -d '{"id":"{{selectedFlight.id}}"}'`} /><button onClick={() => importCurlIntoRuntime(activeRuntimeStepId)}>Import cURL into selected step</button><button onClick={() => { setImportText(sessionCurlText); setImportKind("curl"); setPage("Import & Export"); }}>Open full Import & Export →</button></>}</div>
                <div className="runtime-mapping-select"><label>Mapping connection used for selected values</label><select value={activeConn?.id || ""} onChange={e => setActiveConnId(e.target.value)}><option value="">No mapping connection</option>{connections.map(connection => <option key={connection.id} value={connection.id}>{connection.name} ({connection.rules.length} rules)</option>)}</select><span className="muted">When a result is selected, matching rules are applied to the next request body. Dynamic tokens can also be used for fields not covered by rules.</span></div>
                <div className="runtime-step-list">
                  {interactiveSteps.map((step, stepIndex) => {
                    const isActive = activeRuntimeStepId === step.id;
                    const candidates = getRuntimeCandidates(step.responseBody);
                    let parsed: any = step.responseBody;
                    try { parsed = JSON.parse(step.responseBody || "{}"); } catch { /* show raw text */ }
                    return <article className={`runtime-api-step${isActive ? " active" : ""}`} key={step.id}>
                      <div className="runtime-step-heading">
                        <button className="runtime-step-title" onClick={() => setActiveRuntimeStepId(step.id)}><span className="runtime-step-number">{stepIndex + 1}</span><span><b>{step.apiName}</b><small>{step.request.name || "Unnamed API request"}</small></span></button>
                        <div className="button-group"><span className={`status-chip ${step.error ? "failure" : step.responseBody ? "success" : ""}`}>{step.loading ? "Running…" : step.error ? "Failed" : step.responseBody ? `HTTP ${step.responseStatus ?? "OK"}` : "Not run"}</span><button className="primary" disabled={!!step.loading} onClick={() => { setRuntimeStopped(false); void runInteractiveApiStep(step.id); }}>{step.loading ? "Request running…" : "Hit backend"}</button><button disabled={!step.loading} onClick={() => stopInteractiveRun(step.id)}>■ Stop request</button></div>
                      </div>
                      {isActive && <>
                        <div className="runtime-request-controls">
                          <div><label>API name / component</label><select value={step.apiName} onChange={e => updateRuntimeStep(step.id, current => ({ ...current, apiName: e.target.value as InteractiveApiStep["apiName"] }))}>{Object.keys(sampleApiRequests).map(name => <option key={name} value={name}>{name}</option>)}</select></div>
                          <div><label>Sample request for this API</label><button onClick={() => loadRuntimeSample(step.id, step.apiName)} className="runtime-full-button">Load {step.apiName} sample</button><small className="muted">Loads this component's editable request template.</small></div>
                          <div><label>Load saved request</label><select value={runtimeRequestToLoad} onChange={e => { setRuntimeRequestToLoad(e.target.value); if (e.target.value) loadSavedRequestIntoRuntimeStep(step.id, e.target.value); }}><option value="">Choose saved request…</option>{requests.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
                        </div>
                        <div className="runtime-request-editor">
                          <div className="runtime-url-row"><select value={step.request.method} onChange={e => updateRuntimeStep(step.id, current => ({ ...current, request: { ...current.request, method: e.target.value } }))}>{["GET", "POST", "PUT", "PATCH", "DELETE"].map(m => <option key={m}>{m}</option>)}</select><input value={step.request.url} onChange={e => updateRuntimeStep(step.id, current => ({ ...current, request: { ...current.request, url: e.target.value } }))} placeholder="https://your-api-host/endpoint" /></div>
                          <label className="runtime-toggle-label"><input type="checkbox" checked={step.enabled !== false} onChange={e => updateRuntimeStep(step.id, current => ({ ...current, enabled: e.target.checked }))} /> Enable this API step in the workflow</label><label>Request name</label><input value={step.request.name} onChange={e => updateRuntimeStep(step.id, current => ({ ...current, request: { ...current.request, name: e.target.value } }))} />
                          <div className="runtime-request-tabs">{(["Params", "Authorization", "Headers", "Body", "Scripts", "Settings"] as const).map(tab => <button key={tab} className={runtimeRequestTab === tab ? "selected" : ""} onClick={() => setRuntimeRequestTab(tab)}>{tab}</button>)}</div>
                          {runtimeRequestTab === "Params" && <div className="runtime-tab-panel"><p className="muted">Query parameters are added to the URL when this request is sent.</p><label>Query parameters JSON</label><textarea rows={7} value={step.request.queryJson} onChange={e => updateRuntimeStep(step.id, current => ({ ...current, request: { ...current.request, queryJson: e.target.value } }))} spellCheck={false} /></div>}
                          {runtimeRequestTab === "Authorization" && <div className="runtime-tab-panel"><label>Authorization type</label><select value={runtimeAuth[step.id]?.type || "none"} onChange={e => setRuntimeAuth(prev => ({ ...prev, [step.id]: { type: e.target.value, token: prev[step.id]?.token || "", apiKeyName: prev[step.id]?.apiKeyName || "x-api-key", apiKeyValue: prev[step.id]?.apiKeyValue || "", apiKeyLocation: prev[step.id]?.apiKeyLocation || "header", username: prev[step.id]?.username || "", password: prev[step.id]?.password || "" } }))}><option value="none">No Auth</option><option value="bearer">Bearer Token</option><option value="basic">Basic Auth</option><option value="apiKey">API Key</option></select>
                            {(runtimeAuth[step.id]?.type || "none") === "bearer" && <><label>Bearer token</label><input type="password" autoComplete="off" value={runtimeAuth[step.id]?.token || ""} onChange={e => setRuntimeAuth(prev => ({ ...prev, [step.id]: { type: "bearer", token: e.target.value, apiKeyName: prev[step.id]?.apiKeyName || "x-api-key", apiKeyValue: prev[step.id]?.apiKeyValue || "", apiKeyLocation: prev[step.id]?.apiKeyLocation || "header", username: prev[step.id]?.username || "", password: prev[step.id]?.password || "" } }))} placeholder="Enter bearer token" /></>}
                            {(runtimeAuth[step.id]?.type || "none") === "basic" && <div className="runtime-json-editors"><div><label>Username</label><input value={runtimeAuth[step.id]?.username || ""} onChange={e => setRuntimeAuth(prev => ({ ...prev, [step.id]: { ...(prev[step.id] || { type: "basic", token: "", apiKeyName: "x-api-key", apiKeyValue: "", apiKeyLocation: "header", password: "" }), username: e.target.value } }))} /></div><div><label>Password</label><input type="password" value={runtimeAuth[step.id]?.password || ""} onChange={e => setRuntimeAuth(prev => ({ ...prev, [step.id]: { ...(prev[step.id] || { type: "basic", token: "", apiKeyName: "x-api-key", apiKeyValue: "", apiKeyLocation: "header", username: "" }), password: e.target.value } }))} /></div></div>}
                            {(runtimeAuth[step.id]?.type || "none") === "apiKey" && <><label>API key name</label><input value={runtimeAuth[step.id]?.apiKeyName || "x-api-key"} onChange={e => setRuntimeAuth(prev => ({ ...prev, [step.id]: { ...(prev[step.id] || { type: "apiKey", token: "", apiKeyValue: "", apiKeyLocation: "header", username: "", password: "" }), apiKeyName: e.target.value } }))} /><label>API key value</label><input type="password" value={runtimeAuth[step.id]?.apiKeyValue || ""} onChange={e => setRuntimeAuth(prev => ({ ...prev, [step.id]: { ...(prev[step.id] || { type: "apiKey", token: "", apiKeyName: "x-api-key", apiKeyLocation: "header", username: "", password: "" }), apiKeyValue: e.target.value } }))} /><label>Send API key in</label><select value={runtimeAuth[step.id]?.apiKeyLocation || "header"} onChange={e => setRuntimeAuth(prev => ({ ...prev, [step.id]: { ...(prev[step.id] || { type: "apiKey", token: "", apiKeyName: "x-api-key", apiKeyValue: "", username: "", password: "" }), apiKeyLocation: e.target.value } }))}><option value="header">Header</option><option value="query">Query parameter</option></select></>}
                            <small className="muted">Credentials are stored in this browser's local storage for this prototype. Use a server-side credential vault before production use.</small></div>}
                          {runtimeRequestTab === "Headers" && <div className="runtime-tab-panel"><label>Headers JSON</label><textarea rows={8} value={step.request.headersJson} onChange={e => updateRuntimeStep(step.id, current => ({ ...current, request: { ...current.request, headersJson: e.target.value } }))} spellCheck={false} /><small className="muted">Authorization headers configured in the Authorization tab are applied when sending.</small></div>}
                          {runtimeRequestTab === "Body" && <div className="runtime-tab-panel"><label>Request body JSON — dynamic tokens supported</label><textarea ref={isActive ? runtimeBodyRef : undefined} className="runtime-body-editor" rows={9} value={step.request.body || ""} onChange={e => updateRuntimeStep(step.id, current => ({ ...current, request: { ...current.request, body: e.target.value } }))} spellCheck={false} /></div>}
                          {runtimeRequestTab === "Scripts" && <div className="runtime-tab-panel"><p>Pre-request and post-response scripts are managed in the standalone Request Builder. Load a saved request to reuse its configured request data.</p><button onClick={() => setPage("Requests")}>Open Request Builder</button></div>}
                          {runtimeRequestTab === "Settings" && <div className="runtime-tab-panel"><label>Body content type</label><select value={step.request.bodyContentType || "application/json"} onChange={e => updateRuntimeStep(step.id, current => ({ ...current, request: { ...current.request, bodyContentType: e.target.value } }))}><option value="application/json">JSON</option><option value="application/x-www-form-urlencoded">Form URL encoded</option><option value="text/plain">Text</option></select><p className="muted">Timeout and redirect settings use the backend executor defaults.</p></div>}
                          <div className="runtime-step-actions"><span className="muted">API requests run through the configured backend executor. Example host URLs must be replaced with your real endpoint.</span><button onClick={() => setInteractiveSteps(prev => prev.filter(s => s.id !== step.id))} disabled={interactiveSteps.length <= 1}>Remove step</button></div>
                        </div>
                        {step.error && <div className="error-banner">{step.error}</div>}
                        {step.responseBody && <div className="runtime-response-area"><div className="runtime-response-heading"><div><h3>Response {step.responseStatus ? `(HTTP ${step.responseStatus})` : ""}</h3><p className="muted">Selecting an item stores it as a dynamic value and automatically runs the next configured API step.</p></div><div className="button-group"><button className={runtimeViewMode === "Interactive" ? "selected" : ""} onClick={() => setRuntimeViewMode("Interactive")}>Interactive</button><button className={runtimeViewMode === "Classic JSON" ? "selected" : ""} onClick={() => setRuntimeViewMode("Classic JSON")}>Classic JSON</button></div></div>
                          {runtimeViewMode === "Classic JSON" ? <pre className="runtime-json-output">{typeof parsed === "string" ? parsed : JSON.stringify(parsed, null, 2)}</pre> : <div className="runtime-result-grid">{candidates.map((item, i) => { const entries = item && typeof item === "object" ? Object.entries(item).filter(([k, v]) => typeof v !== "object" && v !== null && !/token|password|secret|credential/i.test(k)).slice(0, 7) : [["Value", item]]; return <article className="runtime-result-card" key={i}><div className="runtime-result-card-title">{String(item?.airlineName || item?.airline || item?.carrier || item?.name || item?.flightNumber || item?.id || `Result ${i + 1}`)}</div>{entries.map(([k, v]) => <div className="runtime-result-field" key={k}><span>{k}</span><b>{String(v)}</b></div>)}<button className="primary" onClick={() => selectInteractiveResult(step.id, item, i)}>{step.apiName === "Availability" ? "Select flight → Price" : step.apiName === "Pricing" ? "Select priced option → Continue" : "Select and continue →"}</button></article>; })}{!candidates.length && <div className="runtime-json-output">Response could not be parsed as JSON, or no selectable objects were found. Switch to Classic JSON to inspect it.</div>}</div>}
                        </div>}
                      </>}
                    </article>;
                  })}
                </div>
                <div className="runtime-selected-context"><b>Current dynamic context</b><pre>{JSON.stringify(selectedRuntimeValues, null, 2)}</pre></div>
              </section>
            </div>
          )}

          {/* ── INTERACTIVE SESSION DESIGNER ─────────────────────────── */}
          {page === "Interactive Sessions" && (
            <div className="interactive-designer-layout">
              <section className="panel interactive-session-list">
                <div className="panel-heading"><h2>Sessions</h2><span className="muted">{interactiveSessions.length} linked</span></div>
                <p className="muted">Each Mapping connection has its own session. Enable or disable fields and configure their display type in the Mapping Rules table.</p>
                {interactiveSessions.map(session => {
                  const conn = connections.find(c => c.id === session.mappingConnectionId);
                  return <div key={session.id} className={`interactive-session-item-wrap${activeSession?.id === session.id ? " active" : ""}`}><button className="interactive-session-item" onClick={() => { setActiveSessionId(session.id); if (conn) setActiveConnId(conn.id); if (session.collectionId) setRuntimeCollectionId(session.collectionId); if (session.apiSteps?.length) setInteractiveSteps(session.apiSteps); }}><b>{session.name}</b><small>{conn?.name || "Mapping connection missing"}</small><span>Collection: {collections.find(c => c.id === session.collectionId)?.name || "Unassigned"}</span><span>{conn?.rules.filter(r => r.interactiveEnabled !== false).length || 0} visible rules</span></button><button className="primary session-run-button" onClick={() => startInteractiveRun(session.id)}>▶ Start</button></div>;
                })}
                <button className="primary" onClick={createInteractiveSession}>＋ Create New Session</button>
              </section>
              <section className="panel interactive-designer-main">
                {activeSession ? <>
                  <div className="panel-heading"><div><h2>Interactive Session Designer</h2><p className="muted">Configure and save this session. Use Run session to open the API runner above and continue through the configured API steps.</p></div><div className="button-group"><button onClick={deleteActiveSession}>Delete session</button><button onClick={() => startInteractiveRun(activeSession.id)}>▶ Start session</button><button onClick={stopInteractiveRun} disabled={!runtimeRunning}>■ Stop</button><button className="primary" onClick={openInteractive}>Preview response UI ↗</button></div></div>
                  <div className="interactive-config-grid">
                    <div><label>Session name</label><input value={activeSession.name} onChange={e => setInteractiveSessions(prev => prev.map(x => x.id === activeSession.id ? { ...x, name: e.target.value } : x))} /></div>
                    <div><label>Mapping connection</label><select value={activeSession.mappingConnectionId} onChange={e => { const target = connections.find(c => c.id === e.target.value); if (!target) return; setInteractiveSessions(prev => prev.map(x => x.id === activeSession.id ? { ...x, mappingConnectionId: target.id } : x)); setActiveConnId(target.id); }}><option value="">Select mapping</option>{connections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
                    <div><label>Collection</label><select value={activeSession.collectionId || ""} onChange={e => setInteractiveSessions(prev => prev.map(x => x.id === activeSession.id ? { ...x, collectionId: e.target.value || undefined } : x))}><option value="">No collection</option>{collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
                    <div><label>Layout</label><select value={activeSession.layout} onChange={e => setInteractiveSessions(prev => prev.map(x => x.id === activeSession.id ? { ...x, layout: e.target.value as InteractiveSessionConfig["layout"] } : x))}><option>Cards</option><option>Table</option><option>Form</option></select></div>
                    <div><label>Associated API request (optional)</label><select value={activeSession.requestId || ""} onChange={e => setInteractiveSessions(prev => prev.map(x => x.id === activeSession.id ? { ...x, requestId: e.target.value || undefined } : x))}><option value="">Use current response / no fixed request</option>{requests.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
                    <div className="interactive-description-field"><label>Description</label><textarea value={activeSession.description} onChange={e => setInteractiveSessions(prev => prev.map(x => x.id === activeSession.id ? { ...x, description: e.target.value } : x))} rows={2} /></div>
                  </div>
                  <div className="interactive-rule-link-heading"><div><h3>Sample Mapping Input</h3><p className="muted">Edit the sample source payload for this session's mapping connection.</p></div><button onClick={() => { const conn = connections.find(c => c.id === activeSession.mappingConnectionId); setSampleMappingDraft(conn?.sampleSourceJson || "{}"); setEditingSampleMapping(v => !v); }}>{editingSampleMapping ? "Close editor" : "Edit sample mapping"}</button></div>
                  {editingSampleMapping && <div className="runtime-sample-mapping-editor"><textarea rows={10} value={sampleMappingDraft} onChange={e => setSampleMappingDraft(e.target.value)} spellCheck={false} /><button className="primary" onClick={() => { try { JSON.parse(sampleMappingDraft); const conn = connections.find(c => c.id === activeSession.mappingConnectionId); if (!conn) throw new Error("Select a mapping connection first."); saveConnections(connections.map(c => c.id === conn.id ? { ...c, sampleSourceJson: sampleMappingDraft } : c)); setEditingSampleMapping(false); setNotice("Sample mapping JSON saved."); } catch (e) { setError(`Sample mapping must be valid JSON: ${String(e)}`); } }}>Save sample mapping</button><button onClick={() => { const conn = connections.find(c => c.id === activeSession.mappingConnectionId); setSampleMappingDraft(conn?.sampleSourceJson || "{}"); }}>Reload saved sample</button></div>}
                  <div className="interactive-rule-link-heading"><div><h3>Interactive Bindings</h3><p className="muted">These bindings come directly from the selected mapping's rule area. Changes to paths and transformations stay in Mapping.</p></div><button onClick={() => { setActiveConnId(activeSession.mappingConnectionId); setPage("Mapping"); }}>Edit mapping rules →</button></div>
                  {(() => { const conn = connections.find(c => c.id === activeSession.mappingConnectionId); return conn ? <div className="interactive-binding-list">{conn.rules.map(rule => <div className={`interactive-binding-row${rule.interactiveEnabled === false ? " disabled" : ""}`} key={rule.id}><div><b>{rule.interactiveLabel || rule.targetPath}</b><small>{rule.sourcePath} → {rule.targetPath}</small></div><span className="interactive-type-label">{rule.interactiveComponent || "Card"}</span><span className={`status-chip ${rule.interactiveEnabled === false ? "failure" : "success"}`}>{rule.interactiveEnabled === false ? "Hidden" : "Visible"}</span><span className="interactive-selected-value">{selectedInteractiveValues[rule.id] !== undefined ? `Selected: ${String(selectedInteractiveValues[rule.id])}` : "No value selected"}</span></div>)}</div> : <div className="empty-response">Choose a valid Mapping connection.</div>; })()}
                  <div className="interactive-designer-footer"><span>Session is saved locally and linked to the selected collection and mapping.</span><div className="button-group"><button onClick={() => setPage("Collections")}>Manage collections</button><button className="primary" onClick={() => { try { const savedSessions = interactiveSessions.map(session => session.id === activeSession.id ? { ...session, apiSteps: interactiveSteps.map(step => ({ ...step, loading: false })) } : session); setInteractiveSessions(savedSessions); localStorage.setItem("aiapistudio.interactiveSessions", JSON.stringify(savedSessions)); setNotice("Interactive session and its API workflow saved locally with request definitions and step enablement."); } catch (e) { setError(`Could not save session: ${String(e)}`); } }}>Save Session</button></div></div>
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
