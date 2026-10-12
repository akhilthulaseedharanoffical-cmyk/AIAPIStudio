# Interactive Session Workspace Updates

## Included in this update

- **Reset session:** clears selected runtime values, mapping selections, and prior response/error state while preserving each API step's request configuration.
- **Create, edit, save, and delete sessions:** session records can be created independently of mapping connections, selected as the active session, edited, saved to browser storage, and deleted after confirmation.
- **Collection association:** each session can be assigned to a Collection. Collection management remains available in its own tab. Existing Request Builder requests can be loaded into individual interactive API steps.
- **Editable sample mapping input:** the active mapping connection's sample source JSON can be edited, validated, saved, or reloaded from the Interactive Sessions page. Mapping rules remain editable in the Mapping tab.
- **cURL import in the session:** paste a cURL command and import its method, URL, headers, query parameters, and body directly into the currently selected API step. The full Import & Export page remains available separately.
- **Independent tabs:** Request Builder, Collections, Environments, Workflows, Mapping, Import & Export, and Interactive Sessions remain separate navigation destinations. Shared data can be selected between tabs without forcing all actions through the interactive runner.

## How to use

1. Open **Interactive Sessions** and select an existing session, or choose **Create New Session**.
2. Choose its Mapping connection and optionally assign a Collection.
3. Load a sample request, select a saved Request Builder request, or import a cURL command into the active step.
4. Edit URL, headers, query JSON, body JSON, and dynamic tokens; use **Send request** to execute.
5. Edit **Sample Mapping Input** for the mapping sample JSON. Use **Edit mapping rules** to change source/target paths and transformations.
6. Click **Save Session** to persist session metadata and settings in this browser. Use **Reset session** to clear runtime results while retaining request definitions.

## Important limitations

- Session configuration, step definitions, and selected runtime values are currently browser-local (`localStorage`), not server-side multi-user session records. Do not assume they sync between browsers or users.
- Collection association stores the selected collection ID on the session. This is not yet a server-side relationship or automatic export of the session into a collection's request list.
- Imported cURL commands should be reviewed before execution. Do not paste production secrets into shared screenshots or commit them into source control.
- Sample URLs are examples/placeholders. Configure real endpoints and authentication before sending requests.
- The app must be run with installed frontend dependencies and the backend API configured. This update received a TypeScript/JSX syntax transpile check; a complete Vite build and end-to-end test were not completed in this environment.
