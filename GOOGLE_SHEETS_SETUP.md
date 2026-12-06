# Google Sheets RSVP Setup

The RSVP form submits to a Netlify Function at `/api/submit-rsvp`. The function adds a row, or updates the existing row for the same mobile number, with these columns:

```text
Timestamp | Full Name | Mobile | No. of Guests | Dietary Requirements | Dietary Specifics | Mehandi | Wedding | Reception
```

This is the same backend and Sheet layout as the v2 site, so v3 can write to a new Sheet or to the same one v2 uses. In the Sheet, the `Mehandi` column holds the Mehendi reply and `Wedding` holds the Nikah reply.

The attendance values written are `Delighted to attend`, `Sorry to miss it` or `Still making plans`.

## 1. Prepare the Sheet

Create a Google Sheet with a tab named `RSVP`.

Add this header row in row 1:

```text
Timestamp	Full Name	Mobile	No. of Guests	Dietary Requirements	Dietary Specifics	Mehandi	Wedding	Reception
```

For an existing Sheet that already has `Dietary Specifics`, archive the Email column if you need the old addresses, then delete column C (Email). Mobile shifts to C and Reception shifts to I. If `Dietary Specifics` is not present yet, insert it after `Dietary Requirements` before deleting Email. Do not simply clear Email cells; the columns must shift left.

The `Dietary Requirements` cell records the party meal counts (for example, `VEG: 1; NON-VEG: 1`); no extra Sheet column or environment variable is needed. The mobile number is the RSVP identifier. Spaces and punctuation are ignored, and an Indian number entered as +91 or as ten digits matches the same row. A repeat reply updates the latest matching row and its timestamp. Reception-only replies preserve any Mehandi and Wedding choices already recorded for that number. Existing duplicate rows are not removed automatically.

Copy the spreadsheet ID from the URL:

```text
https://docs.google.com/spreadsheets/d/SPREADSHEET_ID_HERE/edit
```

## 2. Create Google Credentials

In Google Cloud:

1. Create or open a Google Cloud project.
2. Enable the Google Sheets API.
3. Create a service account.
4. Create a JSON key for that service account.
5. Copy the service account email from the JSON key.

Share your Google Sheet with the service account email as an editor.

## 3. Add Netlify Environment Variables

In Netlify, open the site:

```text
Site configuration -> Environment variables
```

Add:

```text
GOOGLE_SHEET_ID=your spreadsheet ID
GOOGLE_SERVICE_ACCOUNT_EMAIL=your service account email
GOOGLE_PRIVATE_KEY=the private_key from the JSON key
GOOGLE_SHEET_RANGE=RSVP!A:I
```

For `GOOGLE_PRIVATE_KEY`, keep the full key including:

```text
-----BEGIN PRIVATE KEY-----
...
-----END PRIVATE KEY-----
```

If Netlify stores newlines as `\n`, that is okay. The function converts them before signing. When updating an existing site, change only `GOOGLE_SHEET_RANGE` to `RSVP!A:I`; the Sheet ID, service account email, and private key stay the same. Redeploy after changing the range.

## 4. Deploy

Use a Git-connected Netlify site or Netlify CLI so the build includes both:

- the React frontend in `dist`
- the Netlify Function in `netlify/functions`

Build command:

```text
npm run build
```

Publish directory:

```text
dist
```

Functions directory:

```text
netlify/functions
```

## 5. Test

After deploy, submit an RSVP and then submit another reply with the same mobile number. Confirm that the second reply updates the same row. If it fails, check:

```text
Netlify -> Functions -> submit-rsvp -> Logs
```

Common issues:

- Sheet was not shared with the service account email.
- Google Sheets API was not enabled.
- `GOOGLE_PRIVATE_KEY` is incomplete.
- The sheet tab is not named `RSVP`.
