# Grocery Store Manager Dashboard

A browser-based grocery store manager workspace for daily operations, scheduling, employee information, tasks, sales reporting, coaching, and store follow-up.

## New-manager onboarding

Start with the **Getting Started** tile at the top of Home. It provides a six-step sequence, preparation worksheets, review reminders, and device-saved progress. Mark each step complete only after checking the corresponding records. The tile hides after all six steps are confirmed. The header **?** button remains available for Quick Help at any time.

The worksheets are planning aids, not import files. They do not create records or expand the import formats supported by the application.

## Recommended setup order

1. **Employees** — add names and supported details manually, or import names from an already-imported weekly schedule. There is no general employee CSV/XLSX importer.
2. **Schedules** — import a daily or weekly schedule from a PDF or image/photo/screenshot. Choose the schedule type and date, then compare extracted names, departments, and shift times with the source. Correct uncertain text manually. PDF reading requires an internet connection during import.
3. **Tasks and checklists** — create tasks in Tasks. Configure Opening, Midday, and Closing checklist items in the checklist screens or Utilities. Check for existing tasks before creating duplicates.
4. **Sales & report** — enter the sales goal and actual sales, plus available labor, shrink, out-of-stock, and customer-complaint figures. Import a department sales report from a PDF or image/photo/screenshot, review and correct the extracted figures, then confirm. Manual entry remains available; there is no live POS connection.
5. **Coaching** — record factual observations, discussion notes, agreed action steps, and follow-up dates. Check for an existing note about the same conversation before adding another.
6. **Backup & transfer** — download a JSON backup from Utilities after setup and before moving devices or making major changes.

## Import and preparation reference

| Information | Current method | Review before relying on it |
|---|---|---|
| Employee directory | Add employees manually, or import names from an imported weekly schedule | Check spelling and possible duplicate people. This is not a general CSV/XLSX employee importer. |
| Daily / weekly schedules | PDF or image file in Schedule | Confirm schedule type/date; compare each name, department, and shift time with the source. PDF reading needs internet during import. |
| Calendar events | Import an .ics file from Google Calendar or Outlook | Imports a copy for the selected future date range; it does not remain synchronized. Re-import to refresh. |
| Tasks | Create tasks in Tasks | Check existing items before adding another task for the same work. |
| Sales results | Import a PDF or image/photo/screenshot in Sales & report, or enter figures manually | Review extracted values before confirming; check the business date and avoid duplicate imports. PDF reading requires an internet connection. |
| Coaching | Enter records in Coaching | Verify the employee and search for a duplicate note about the same conversation. |

### Preparation worksheets

These are suggested fields to gather before using the app. They are not supported upload templates.

- **Employee list:** Full name · Department/role · Phone (if needed) · Availability notes
- **Schedule review:** Employee · Department · Day/date · Start · End · Source checked?
- **Task planning:** Task name · Department/area · Assigned to · Due time · Priority · Notes
- **Daily results:** Date · Sales goal · Actual sales · Labor · Shrink · Out-of-stocks · Customer complaints · Notes
- **Coaching note:** Date · Employee · Observable situation · Discussion · Agreed action · Support needed · Follow-up date
- **Backup record:** Download date · File verified · Secure storage location

## Data storage, backup, and restore

- This browser version stores application records on the current browser/device. It does not provide automatic cloud synchronization between devices.
- Schedule files and parsed schedule records use browser IndexedDB. Other application state uses browser local storage.
- Use Utilities → Backup & transfer → Download backup to create a JSON backup.
- Keep downloaded backup files in a secure location and create backups regularly.
- **Restore replaces the data currently in this browser.** Confirm that you selected the intended backup file before restoring.
- Moving to another device or browser requires restoring a backup there. Do not assume records have synchronized automatically.
- Onboarding progress is stored separately in local storage and does not replace operational records.
- The optional PIN privacy lock is a convenience screen, not strong account-based access control.

## Deployment and updates

The repository default branch is `main`. The Cloudflare Pages project used for the dashboard is `grocerymanagerdashboard-index-html`.

For application changes, use a separate feature branch and pull request. Review the Cloudflare Pages preview deployment and test on desktop and mobile before merging to `main`. A successful GitHub merge does not by itself prove that the production Pages deployment has finished; verify the Cloudflare deployment status.

Do not put real employee or coaching information into a public preview unless preview access is protected appropriately.


## In-app feedback and feature requests

The Help (?) menu includes **Send feedback**. App users can report a problem, request a feature, or suggest an improvement without signing in to GitHub. Each accepted submission creates a GitHub issue in the configured repository. The issue is tagged by type and includes the selected app section, app version, short title, and details.

The feedback endpoint is a Cloudflare Pages Function at `/api/feedback`. The GitHub token is used only by that server-side function and must never be placed in `index.html`, browser storage, or a public variable.

### One-time Cloudflare setup

1. Create a **fine-grained GitHub personal access token** scoped only to this repository, with **Issues: Read and write** permission. Do not grant repository contents or administration access.
2. In Cloudflare, open the Pages project `grocerymanagerdashboard-index-html` → **Settings** → **Environment variables**.
3. Add these variables for both **Production** and **Preview** as appropriate:
   - `GITHUB_REPO` — `slfrench2/GroceryManagerDashboard.index.html`
   - `GITHUB_TOKEN` — the fine-grained token; mark it as a secret.
   - `TURNSTILE_SITE_KEY` — the public Turnstile site key.
   - `TURNSTILE_SECRET_KEY` — the Turnstile secret key; mark it as a secret.
4. Create a Cloudflare Turnstile widget and allow the exact production hostname and the branch-preview hostname you intend to test. Use the same site key and secret in the matching Pages environments.
5. Save the settings and trigger a new Pages deployment. Pages environment-variable changes are applied to new deployments, not retroactively to an existing deployment.
6. Test one submission from the app and confirm that a labeled issue appears in the GitHub repository.

If any required setting is missing, the in-app form remains visible but will not enable submission. Turnstile verification, same-origin checks, input limits, and a hidden honeypot field help protect the public endpoint. Do not include employee/customer names, personal information, passwords, or confidential store information in feedback. Screenshot/file upload is intentionally not included in this first version.

**Access note:** this feature does not change the dashboard's existing Cloudflare Access policy. Only people already authorized to open the app can use its feedback form. They do not need GitHub accounts.

## Troubleshooting

- **Schedule or Sales PDF import fails:** confirm the device is online while importing so the PDF reader can load. Sales PDFs are limited to 20 pages and 25 MB. Scanned PDF pages are read with OCR; try a clear photo/screenshot if the PDF cannot be read.
- **Imported schedule is not visible:** confirm the selected schedule type/date and check both Daily and Weekly schedule views.
- **Employee names are not available to import:** import a weekly schedule first. The name importer uses schedule data; it cannot extract names from arbitrary photos/screenshots.
- **A name or record may be duplicated:** compare the person, date, department, and details with existing records before adding another. Similar names are not proof that two records belong to the same person.
- **Data is missing on another device:** local browser data does not sync automatically. Restore a recent JSON backup on the destination device.
- **Before clearing browser data:** download and verify a backup first.

## Privacy and operational notes

Employee contact information and coaching records can be sensitive. Limit access to the manager responsible for the dashboard, protect the device, and follow company policies for handling employee records. The current browser storage model is device-local and should not be described as a secure multi-user cloud database.
