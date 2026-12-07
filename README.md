# Grocery Store Manager Dashboard

A browser-based grocery store manager workspace for daily operations, scheduling, employee information, tasks, sales reporting, coaching, and store follow-up.

## Getting started

Open the dashboard and use the Getting Started tile on Home for the in-app setup sequence. The ? button in the header opens Quick Help shortcuts to the relevant sections.

Recommended setup order:

1. **Employees** — add employee names, phone numbers, and availability. You can also import names from an already-imported weekly schedule. This is not a general CSV/spreadsheet employee importer.
2. **Schedule** — import a daily or weekly schedule from a PDF or image/photo/screenshot. Choose the schedule type and date. Review the daily and weekly schedule views after import. PDF reading requires an internet connection during import.
3. **Tasks and checklists** — create tasks in Tasks. Configure Opening, Midday, and Closing checklist items in the checklist screens or Utilities.
4. **Sales & report** — enter the sales goal and actual sales, plus available labor, shrink, out-of-stock, and customer-complaint figures. Sales entry is manual; there is no live POS connection.
5. **Coaching** — record factual observations, discussion notes, agreed action steps, and follow-up dates.
6. **Backup & transfer** — open Utilities and download a JSON backup before moving to another device or clearing browser data.

## Import reference

| Information | Current method | Important notes |
|---|---|---|
| Employee directory | Add employees manually, or import names from an imported weekly schedule | The schedule-name importer is not a general CSV/XLSX importer. Review names before relying on them. |
| Daily / weekly schedules | PDF or image file in Schedule | Select Daily or Weekly and the relevant date. PDF reading needs internet during import. Imported schedules are stored in browser IndexedDB on this device. |
| Calendar events | Import an .ics file from Google Calendar or Outlook | Imports a copy of events for the selected future date range; it does not remain synchronized. Re-import to refresh. |
| Tasks | Create tasks in Tasks | Add assignments, due times, and optional photos. |
| Sales results | Enter figures in Sales & report | Manual entry; no live point-of-sale integration. |
| Coaching | Enter records in Coaching | Records are stored locally in this browser. |

## Data storage, backup, and restore

- This browser version stores application records on the current browser/device. It does not provide automatic cloud synchronization between devices.
- Schedule files and parsed schedule records use browser IndexedDB. Other application state uses browser local storage.
- Use Utilities → Backup & transfer → Download backup to create a JSON backup.
- Keep downloaded backup files in a secure location and create backups regularly.
- **Restore replaces the data currently in this browser.** Confirm that you selected the intended backup file before restoring.
- Moving to another device or browser requires restoring a backup there. Do not assume records have synchronized automatically.
- The optional PIN privacy lock is a convenience screen, not strong account-based access control.

## Deployment and updates

The repository default branch is main. The Cloudflare Pages project used for the dashboard is grocery-store-manager-hub.

For application changes, use a separate feature branch and pull request. Review the Cloudflare Pages preview deployment and test on desktop and mobile before merging to main. A successful GitHub merge does not by itself prove that the production Pages deployment has finished; verify the Cloudflare deployment status.

Do not put real employee or coaching information into a public preview unless preview access is protected appropriately.

## Troubleshooting

- **Schedule PDF import fails:** confirm the device is online while importing so the PDF reader can load. Try a clear photo/screenshot if the PDF cannot be read.
- **Imported schedule is not visible:** confirm the selected schedule type/date and check both the Daily and Weekly schedule views.
- **Employee names are not available to import:** import a weekly schedule first. The name importer uses schedule data; it cannot extract names from arbitrary photos/screenshots.
- **Data is missing on another device:** local browser data does not sync automatically. Restore a recent JSON backup on the destination device.
- **Before clearing browser data:** download and verify a backup first.

## Privacy and operational notes

Employee contact information and coaching records can be sensitive. Limit access to the manager responsible for the dashboard, protect the device, and follow company policies for handling employee records. The current browser storage model is device-local and should not be described as a secure multi-user cloud database.