# Export quick reference

| Export | How to use it | Output | Access |
| --- | --- | --- | --- |
| Tournament registrations | `/tournament export id:<id> format:<csv\|excel>` | CSV; `excel` is spreadsheet-compatible CSV with a UTF-8 BOM, not `.xlsx` | Pro or Elite, with Manage Guild permission |
| Scrim data | `/scrim export id:<id>` | CSV of the scrim, teams, members, fixtures, and stored results | Pro or Elite, with Manage Guild permission |
| Dashboard analytics | Dashboard → Analytics → Export | CSV for Pro/Elite; JSON for Elite | Authenticated guild access and the corresponding plan feature |

Exports are generated from the selected guild's current local data and do not modify it. They may contain Discord IDs and participant information; keep downloaded files private.

For details and troubleshooting, see [TOURNAMENT_EXPORT_GUIDE.md](TOURNAMENT_EXPORT_GUIDE.md). Use `/premium features` and `/premium limits` to confirm the running version's plan access.