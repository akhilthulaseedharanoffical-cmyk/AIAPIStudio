export const API = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "http://localhost:51346";
export type ApiRequest = { id?: string; apiCollectionId?: string; name: string; method: string; url: string; headersJson: string; queryJson: string; body?: string; bodyContentType?: string; interactiveEnabled?: boolean };
export async function call<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem("aiapistudio.token");
  const headers: Record<string, string> = { ...(init.body ? { "Content-Type": "application/json" } : {}), ...(init.headers as Record<string,string> ?? {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API}${path}`, { ...init, headers });
  if (!response.ok) { const detail = await response.text().catch(() => ""); throw new Error(`${response.status} ${response.statusText}${detail ? `: ${detail}` : ""}`); }
  if (response.status === 204) return undefined as T;
  const text = await response.text(); return (text ? JSON.parse(text) : undefined) as T;
}
const json = (method: string, value?: unknown): RequestInit => ({ method, ...(value === undefined ? {} : { body: JSON.stringify(value) }) });
export const execute = (x: ApiRequest, signal?: AbortSignal) => call<any>("/api/execution/request", { ...json("POST", x), signal });
export const renderInteractive = (x: { body: string; contentType: string }) => call<any>("/api/execution/interactive", json("POST", x));
export const aiGenerate = (instruction: string) => call<any>("/api/ai/generate-request", json("POST", { instruction }));
export const getRequests = () => call<ApiRequest[]>("/api/requests");
export const createRequest = (x: ApiRequest) => call<ApiRequest>("/api/requests", json("POST", x));
export const updateRequest = (id: string, x: ApiRequest) => call<ApiRequest>(`/api/requests/${id}`, json("PUT", x));
export const deleteRequest = (id: string) => call<void>(`/api/requests/${id}`, json("DELETE"));
export const getProjects = () => call<any[]>("/api/projects");
export const createProject = (name: string) => call<any>("/api/projects", json("POST", { name, workspaceId: "00000000-0000-0000-0000-000000000000" }));
export const getCollections = () => call<any[]>("/api/collections");
export const createCollection = (x: any) => call<any>("/api/collections", json("POST", x));
export const getEnvironments = () => call<any[]>("/api/environments");
export const createEnvironment = (x: any) => call<any>("/api/environments", json("POST", x));
export const getWorkflows = () => call<any[]>("/api/workflows");
export const createWorkflow = (x: any) => call<any>("/api/workflows", json("POST", x));
export const getTests = () => call<any[]>("/api/tests");
export const createTest = (x: any) => call<any>("/api/tests", json("POST", x));
export const applyMapping = (x: any) => call<any>("/api/mappings/apply", json("POST", x));
