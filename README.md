# Het grote quote boek

Een responsieve Nederlandstalige quote-website met openbare inzendingen, directe publicatie en één adminrol voor verwijderen.

## Wat zit erin?
- Iedereen met de link kan quotes bekijken en toevoegen.
- Velden: persoon, quote, locatie en optionele beschrijving.
- Zoeken door alle velden.
- Admin kan inloggen en quotes verwijderen.
- Beveiliging via Supabase Row Level Security (RLS).

## Online zetten: wat je nodig hebt
Dit project is de websitecode. Het staat nog niet publiek online. Voor een echte gedeelde website zijn een Supabase-project en een hostingaccount nodig.

### 1. Maak een Supabase-project
1. Ga naar https://supabase.com en maak een project aan.
2. Open **SQL Editor**.
3. Plak de inhoud van `supabase/schema.sql` en voer die uit.
4. Ga naar **Project Settings → API** en kopieer de Project URL en anon/public key.

### 2. Stel de website in
1. Maak in de projectmap een bestand `.env` op basis van `.env.example`.
2. Vul de waarden in:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Installeer Node.js (LTS).
4. Voer in deze map uit:
   ```bash
   npm install
   npm run dev
   ```
5. Voor een productieversie:
   ```bash
   npm run build
   ```
   De publiceerbare bestanden staan daarna in `dist`.

### 3. Maak het enige admin-account
1. In Supabase: **Authentication → Users → Add user**.
2. Maak het admin-account aan met het gewenste e-mailadres en een sterk wachtwoord.
3. Geef dit account de adminrol via **SQL Editor**. Vervang het e-mailadres:
   ```sql
   update auth.users
   set raw_app_meta_data =
     coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where email = 'admin@jouwdomein.nl';
   ```
4. Log op de website in via **Admin**. Alleen dit account kan verwijderen.

Belangrijk: stel de rol in `app_metadata` in, niet in `user_metadata`. Bezoekers mogen geen account aanmaken via de website; de publieke inzendfunctie gebruikt de anon-key en RLS. Bewaar nooit een Supabase `service_role`-key in de browser of in `.env` met een `VITE_`-prefix.

### 4. Publiceer de website
Je kunt de map koppelen aan bijvoorbeeld Vercel of Netlify:
- Build command: `npm run build`
- Output directory: `dist`
- Voeg dezelfde twee `VITE_`-variabelen toe aan de hostinginstellingen.
- Koppel daarna een eigen domeinnaam als je dat wilt.

## Beveiligingsnotities
- Publiek lezen en invoegen is bewust toegestaan volgens de gekozen instellingen.
- Verwijderen is door RLS beperkt tot ingelogde gebruikers met `app_metadata.role = admin`.
- Er is geen publieke update-policy.
- Omdat inzenden openbaar is, kan spam ontstaan. Voeg voor een drukbezochte site eventueel CAPTCHA/rate limiting of een moderatiefunctie toe.
