# Interactive Sessions and Mapping Integration

## Purpose

Interactive Sessions let a user present selected values from an API response as cards, table rows, form fields, dropdown options, or selection buttons. Each Mapping connection has a linked session, and every mapping rule can independently be shown or hidden in that session.

## UI locations

1. **Request Builder → Response → Interactive** shows an inline interactive view of the current response using the active Mapping connection's rules.
2. **Open Interactive** opens a separate window, leaving the Request Builder in place.
3. **Interactive Sessions** in the sidebar is the session configuration area. Configure the session name, description, layout, optional saved request association, and inspect its bindings.
4. **Mapping → Mapping Rules → Interactive Binding / Rule** is the source of truth for each displayed field. Set `Show in Interactive`, edit its display label, and select the component type. Source path, target path, and transformation remain in the mapping rule.

## Selection-to-mapping flow

- Interactive controls send a selected value back to the parent AI API Studio window using a same-origin `postMessage`.
- The app stores the selection in browser local storage and shows it in the linked session and mapping rule area.
- When the Mapping Engine Test Bench runs, a selected value for a rule overrides that rule's source value before mapping. This supports interactive selection, such as choosing a flight ID, before generating the next request payload.
- Selections persist per browser until cleared by browser storage; they are not shared between users or browsers.

## Supported interactive control types

- **Card**: displays a value with a selection action.
- **Table Row**: displays a label/value row.
- **Form Field**: editable input whose value can be selected back into the mapping flow.
- **Dropdown Option**: dropdown control populated with the current bound value. Multi-option choices require the source API or a later options configuration to provide more than one option.
- **Selection Button**: select the bound value directly.

Session layout can be Cards, Table, or Form. Mapping bindings determine which response values appear and their individual control types.

## Persistence and limitations

In this build, interactive session configuration and selected values are saved in the browser's `localStorage`. Mapping connections/rules are also browser-local in the current UI. The optional request association is metadata for the designer; the complete backend workflow engine is not yet wired to automatically execute the associated request. This change does not claim server-side multi-user persistence or full workflow orchestration.

## Security notes

- Provider responses are rendered as text, not executed as HTML or JavaScript.
- The separate preview escapes dynamic values before writing the preview document.
- The selection message is accepted only from the same origin and only for the expected message type.
- Do not store production credentials in session configuration or local storage.
