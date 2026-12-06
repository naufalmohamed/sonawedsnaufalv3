# Sona with Naufal — e-invite (v3)

A mobile-first wedding e-invite built with React and Vite. It is styled after the printed card:
watercolour florals, olive script, Garamond text and gold rules.

- **Envelope opening:** a sage envelope sealed with the SN monogram. Tapping the seal opens the flap,
  slides the card out and zooms into the invitation.
- **Invitation:** the card's wording, each event with Directions and Save the date buttons,
  and a countdown to the Nikah.
- **RSVP:** name, mobile, party size, meal counts, dietary notes and attendance per event.
  It is saved to Google Sheets through a Netlify Function, the same backend as v2.

## Run locally

```bash
npm install
npm run dev
```

Open `/` for the full invitation or `/r` for the reception-only invitation (`?reception_only=true` also works).

`npm run dev` shows the RSVP form, but submitting it needs the Netlify Function and its Google credentials.
To test the RSVP locally, run `npx netlify dev` with a `.env` file filled in from `.env.example`.

## Deploy to Netlify

Connect this folder to a Netlify site. `netlify.toml` builds the site, serves the reception invitation at `/r`,
and routes `/api/submit-rsvp` to `netlify/functions/submit-rsvp.js`.

Set the Google Sheets environment variables described in `GOOGLE_SHEETS_SETUP.md`. The function adds a row,
or updates the existing row for the same mobile number, in `RSVP!A:I`:

`Timestamp | Full Name | Mobile | No. of Guests | Dietary Requirements | Dietary Specifics | Mehandi | Wedding | Reception`

## Editing details

Event dates, times, venues and map links are in the `EVENTS` list at the top of `src/main.jsx`.
The RSVP deadline is `RSVP_BY` in the same file.

## Build

```bash
npm run build
```
