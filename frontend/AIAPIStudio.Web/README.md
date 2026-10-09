# AI API Studio Web

React + TypeScript frontend for the AI API Studio .NET API.

## Run

1. Start `AIAPIStudio.API` from Visual Studio. If using the IIS Express launch profile, the default frontend API URL is `http://localhost:51346`. If using the project profile, create `frontend/AIAPIStudio.Web/.env.local` containing `VITE_API_BASE_URL=http://localhost:5000`.
2. From this directory run:

   ```bash
   npm install
   npm run dev
   ```

3. Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

## Current frontend behavior

- Workspace navigation switches between Requests, Collections, Environments, Workflows, Tests, Mapping, Documentation, and AI Assistant.
- Requests can be executed through `POST /api/execution/request`; saved requests use the backend request CRUD routes.
- Collections, environments, workflows, and test definitions use the matching list/create endpoints. Their forms require existing project IDs, and tests also require an existing request ID.
- Mapping calls `POST /api/mappings/apply`; AI generation calls `POST /api/ai/generate-request`; the interactive viewer calls `POST /api/execution/interactive`.
- Documentation opens the backend Swagger UI.

The current backend does not yet provide workflow execution, test execution, visual workflow editing, OpenAPI import, or full authentication UI. Those are not represented as completed features in this frontend. Configure secrets and database connection strings on the backend; do not store provider secrets in frontend environment variables.


## Request configuration tabs

The Request Builder now includes Params, Authorization, Headers, Body, Scripts, and Settings. Params and authorization are applied when sending requests through the .NET execution endpoint. Request definitions are persisted by the backend; the additional editor preferences are stored in browser local storage and sensitive auth values are kept in session storage. Do not use browser storage for production secrets in shared devices.

The Scripts tab does not execute arbitrary JavaScript. It supports restricted post-response assertions, one per line, such as `status == 200` or `body.code == "200"`. Pre-request JavaScript is an authoring placeholder until a dedicated sandboxed server-side script runtime is implemented. Timeout is enforced by the frontend abort signal; redirect and SSL settings are displayed as preferences and still require server-side enforcement for production use.
