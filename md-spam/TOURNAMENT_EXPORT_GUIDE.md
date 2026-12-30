# Tournament and scrim exports

Exports are generated from the selected guild's local data and returned to the requester. Do not share exported files publicly if they contain Discord IDs or participant information.

## Tournament exports

Use `/tournament export id:<tournament-id> format:<csv|excel>`. The `excel` option is **CSV with a UTF-8 BOM** for spreadsheet compatibility; it is not a native `.xlsx` workbook. The bot sends the export as an ephemeral attachment.

Exports include tournament metadata and available participant registration fields. Missing optional fields are left blank. CSV values are escaped; the export operation does not modify tournament data.

## Scrim exports

Use `/scrim export id:<scrim-id>`. This returns a CSV containing the scrim, teams, members, fixtures, and result state currently stored for that guild.

## Access and plan limits

Export availability is controlled by the central plan configuration and feature gates. Tournament CSV and spreadsheet-compatible export and scrim export are Pro/Elite features in the current plan configuration. Confirm the current guild status with `/premium features`; older documentation or screenshots may show different limits.

Dashboard/API exports require an authenticated session and access to the selected guild. Bot command permissions and plan checks also apply.

## Troubleshooting

- Check the tournament/scrim ID and that it exists in the current guild.
- Check `/premium status` and `/premium features` if the command or dashboard action is unavailable.
- Try a smaller export if Discord rejects a large attachment.
- Keep the exported CSV private and remove it when it is no longer needed.
