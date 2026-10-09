# Architecture

API -> Application -> Domain
Infrastructure implements Application interfaces.
Frontend communicates only with API.
Provider APIs are never called directly from the browser.
Worker handles future schedules.
