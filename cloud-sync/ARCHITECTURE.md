# Personal cloud synchronization foundation

## Goal

Add cross-device synchronization to the existing Grocery Manager Dashboard without replacing its interface or losing browser-local data. The first deployment is one manager and one store. The data model must support multiple stores and role-based memberships later.

## Current application storage inventory

The current app is not a single localStorage document:

- Main application state: `groceryManagerAppV1`
- Department Management: `gsmDepartmentManagementV1`
- Daily closeouts: `gsmDailyCloseoutsV1`
- Home card state: `gsmHomeCardStatesV1`
- Display preferences: `gsmPrefs`
- Other independently stored preferences/settings include `gsmPhase3SettingsV1`, `gsmHomeLayoutV1`, `gsmRememberSectionV1`, `gsmLastSectionV1`, and onboarding progress.
- IndexedDB `gsmSchedules`, object store `schedules`: schedule records can contain source files / parsed schedule data.
- IndexedDB `gsmTasks`, object store `photos`: task photo collections.
- Department records can also contain walk/inspection photos and other embedded media.

The existing JSON backup includes the main state, schedules, task photos, daily closeouts, Department Management, and home-card state. A sync migration must cover all relevant data, not just the main state object.

## Proposed architecture

- Cloudflare Pages remains the static application host.
- Pages Functions provide same-origin authenticated API endpoints.
- Cloudflare Access protects the app and API for the initial personal deployment. The function independently validates the Access JWT; browser-supplied user IDs or store IDs are never trusted.
- Cloudflare D1 stores versioned structured records, store membership, and sync metadata.
- Cloudflare R2 is reserved for binary attachments (schedule source files and photos); binary data should not be packed into large D1 JSON rows.
- The browser retains a local working copy for responsiveness and offline use. Changes are queued and synchronized when connectivity returns.
- Every write is scoped server-side to the authenticated user's authorized store.
- Use optimistic concurrency/version checks. Conflicting edits must be surfaced for review rather than silently overwriting newer data.
- Keep manual JSON backup/restore available.

## Initial rollout

1. Confirm the Cloudflare Pages project and deployment branch; keep this feature branch preview-only.
2. Create D1 and (when attachment sync is implemented) R2 bindings for Preview first.
3. Configure a Cloudflare Access application and policy allowing only the owner's account. Set the Access team domain and application audience as server-side bindings/secrets.
4. Deploy and test an authenticated health/identity endpoint.
5. Implement export/import migration from the current browser stores, with a preview, backup, and explicit confirmation.
6. Add incremental record synchronization, conflict handling, attachment upload/download, and offline queue.
7. Test phone-to-computer and computer-to-phone behavior before enabling production.

## Safety constraints

- Never place Access credentials, API tokens, or database credentials in `index.html`, browser storage, or Git.
- Do not enable sync until Access, D1, and the server-side authorization checks are configured and tested.
- Do not overwrite local data during initial migration. Make a downloadable backup and show a migration preview first.
- Do not merge this branch or change the production deployment as part of the foundation work.
- Corporate UKG / GoSpotCheck data is outside this personal sync scope and requires separate authorization.


## Implementation notes (Preview branch)

- The first Store 056 seed is the `app_state/main` record. It is preserved; later migration must not replace it silently.
- The API currently permits one record per write. Each write is a single conditional SQLite upsert using the caller's expected version. A stale version returns HTTP 409 with the current cloud record and does not overwrite it.
- Multi-record batches are intentionally rejected for now. A sequence of per-record writes can be retried safely only after each record's returned version is recorded; do not describe the current API as an atomic multi-record transaction.
- The API checks the authenticated membership role server-side and only allows the Store 056 manager role in this initial single-manager rollout.
- Current structured data sources identified in `index.html`: main state, Department Management, daily closeouts, home-card state, display preferences, home layout, last-section/onboarding preferences, and the schedules IndexedDB store.
- Task photos are in a separate IndexedDB store and may contain binary images. They are not migrated through the JSON record endpoint; implement R2 object upload/download and metadata references before including them.
- A future client adapter must scan and report local/cloud inventory first, back up before any pull, upload only missing records on initial migration, and never overwrite local records automatically when a version conflict exists.
- Automatic background synchronization is not enabled by this implementation.
