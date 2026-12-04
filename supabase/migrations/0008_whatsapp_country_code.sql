-- The representative's WhatsApp number now comes with any country code (E.164: +<code><number>, up to 15 digits).
-- Indian numbers are still checked strictly (+91 and 10 digits starting 6–9). Run after 0007.
alter table registrations drop constraint if exists registrations_rep_whatsapp_check;
alter table registrations add constraint registrations_rep_whatsapp_check
  check (rep_whatsapp ~ '^\+[1-9][0-9]{6,14}$' and (rep_whatsapp !~ '^\+91' or rep_whatsapp ~ '^\+91[6-9][0-9]{9}$'));
