import crypto from 'node:crypto';

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const SHEET_RANGE = process.env.GOOGLE_SHEET_RANGE || 'RSVP!A:I';

const json = (body, status = 200) =>
  Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store'
    }
  });

const base64Url = (value) =>
  Buffer.from(value)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

const getPrivateKey = () => {
  const key = process.env.GOOGLE_PRIVATE_KEY;
  return key?.replace(/\\n/g, '\n');
};

const createJwt = () => {
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = getPrivateKey();

  if (!clientEmail || !privateKey) {
    throw new Error('Google service account environment variables are missing.');
  }

  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claim = {
    iss: clientEmail,
    scope: GOOGLE_SHEETS_SCOPE,
    aud: GOOGLE_TOKEN_URL,
    exp: now + 3600,
    iat: now
  };
  const unsignedToken = `${base64Url(JSON.stringify(header))}.${base64Url(JSON.stringify(claim))}`;
  const signature = crypto.createSign('RSA-SHA256').update(unsignedToken).sign(privateKey);

  return `${unsignedToken}.${base64Url(signature)}`;
};

const getAccessToken = async () => {
  const assertion = createJwt();
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion
    })
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error_description || result.error || 'Google authentication failed.');
  }

  return result.access_token;
};

const normalizeStatus = (value) => String(value || '').trim();

const normalizeMobile = (value) => {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (digits.length === 14 && digits.startsWith('0091')) return digits.slice(4);
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
};

export const validatePayload = (payload) => {
  const fullName = String(payload?.fullName || '').trim();
  const mobile = String(payload?.mobile || '').trim();
  const mobileKey = normalizeMobile(mobile);
  const guestCount = Number(payload?.guestCount);
  const legacyDiet = String(payload?.dietaryRequirements || '').trim();
  const vegCount = payload?.vegCount == null && legacyDiet === 'VEG' ? guestCount : Number(payload?.vegCount);
  const nonVegCount = payload?.nonVegCount == null && legacyDiet === 'NON-VEG' ? guestCount : Number(payload?.nonVegCount);
  const meals = payload?.vegCount == null && payload?.nonVegCount == null && ['VEG', 'NON-VEG'].includes(legacyDiet)
    ? { veg: legacyDiet === 'VEG' ? guestCount : 0, nonVeg: legacyDiet === 'NON-VEG' ? guestCount : 0 }
    : { veg: vegCount, nonVeg: nonVegCount };
  const dietaryRequirements = `VEG: ${meals.veg}; NON-VEG: ${meals.nonVeg}`;
  const dietaryDetails = String(payload?.dietaryDetails || '').trim();
  const receptionOnly = payload?.receptionOnly === true;
  const events = payload?.events || {};
  const mehandi = receptionOnly ? '' : normalizeStatus(events.mehandi);
  const wedding = receptionOnly ? '' : normalizeStatus(events.wedding);
  const reception = normalizeStatus(events.reception);

  if (!fullName || !mobile || !Number.isSafeInteger(guestCount) || guestCount < 1 || !reception || (!receptionOnly && (!mehandi || !wedding))) {
    return { error: receptionOnly
      ? 'Please complete your name, mobile number, guests, and reception attendance.'
      : 'Please complete your name, mobile number, guests, and all event selections.' };
  }
  if (!/^[+\d\s().-]+$/.test(mobile) || mobileKey.length < 7 || mobileKey.length > 15) {
    return { error: 'Please enter a valid mobile number, including a country code if needed.' };
  }
  if (!Number.isSafeInteger(meals.veg) || !Number.isSafeInteger(meals.nonVeg) || meals.veg < 0 || meals.nonVeg < 0 || meals.veg + meals.nonVeg !== guestCount) {
    return { error: 'Please count one VEG or NON-VEG meal for each person in your party.' };
  }
  if (dietaryDetails.length > 500) {
    return { error: 'Please keep dietary specifics under 500 characters.' };
  }

  return {
    data: {
      fullName,
      mobile,
      mobileKey,
      guestCount,
      dietaryRequirements,
      dietaryDetails,
      receptionOnly,
      mehandi,
      wedding,
      reception
    }
  };
};

const saveRsvpRow = async (entry) => {
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!spreadsheetId) throw new Error('GOOGLE_SHEET_ID is missing.');

  const rangeMatch = SHEET_RANGE.match(/^(.+)!A:I$/i);
  if (!rangeMatch) throw new Error('GOOGLE_SHEET_RANGE must cover the nine RSVP columns, for example RSVP!A:I.');
  const sheetName = rangeMatch[1];
  const endpoint = 'https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(spreadsheetId) + '/values/';
  const accessToken = await getAccessToken();
  const readResponse = await fetch(endpoint + encodeURIComponent(SHEET_RANGE), {
    headers: { Authorization: 'Bearer ' + accessToken }
  });
  const readResult = await readResponse.json();
  if (!readResponse.ok) {
    throw new Error(readResult.error?.message || 'Could not read RSVP rows from Google Sheets.');
  }

  const rows = readResult.values || [];
  const header = rows[0] || [];
  const heading = (index) => String(header[index] || '').trim().toLowerCase();
  if (heading(1) !== 'full name' || heading(2) !== 'mobile' || heading(8) !== 'reception') {
    throw new Error('RSVP Sheet headers must have Full Name in B, Mobile in C, and Reception in I.');
  }

  let rowNumber = 0;
  for (let index = rows.length - 1; index >= 1; index -= 1) {
    if (normalizeMobile(rows[index]?.[2]) === entry.mobileKey) {
      rowNumber = index + 1;
      break;
    }
  }
  const existingRow = rowNumber ? rows[rowNumber - 1] : null;
  const values = [[
    new Date().toISOString(),
    entry.fullName,
    entry.mobile,
    entry.guestCount,
    entry.dietaryRequirements,
    entry.dietaryDetails,
    entry.receptionOnly && existingRow ? existingRow[6] || '' : entry.mehandi,
    entry.receptionOnly && existingRow ? existingRow[7] || '' : entry.wedding,
    entry.reception
  ]];

  const writeRange = rowNumber
    ? sheetName + '!A' + rowNumber + ':I' + rowNumber
    : SHEET_RANGE;
  const writeUrl = new URL(endpoint + encodeURIComponent(writeRange) + (rowNumber ? '' : ':append'));
  writeUrl.searchParams.set('valueInputOption', 'RAW');
  if (!rowNumber) writeUrl.searchParams.set('insertDataOption', 'INSERT_ROWS');

  const writeResponse = await fetch(writeUrl, {
    method: rowNumber ? 'PUT' : 'POST',
    headers: {
      Authorization: 'Bearer ' + accessToken,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ values })
  });
  const writeResult = await writeResponse.json();
  if (!writeResponse.ok) {
    throw new Error(writeResult.error?.message || 'Could not save RSVP to Google Sheets.');
  }
  return { updated: Boolean(rowNumber) };
};
export default async (request) => {
  if (request.method !== 'POST') {
    return json({ error: 'Method not allowed.' }, 405);
  }

  try {
    const payload = await request.json();
    const validation = validatePayload(payload);
    if (validation.error) return json({ error: validation.error }, 400);

    const result = await saveRsvpRow(validation.data);
    return json({ ok: true, updated: result.updated });
  } catch (error) {
    console.error('RSVP submission failed:', error);
    return json({ error: 'Unable to save RSVP right now. Please try again shortly.' }, 500);
  }
};

export const config = {
  path: '/api/submit-rsvp'
};
