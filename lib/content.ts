/* Built-in defaults and helpers. The live values come from the Supabase
   `editions` and `settings` tables through lib/data.ts; these defaults are
   used until Supabase is configured, and as a fallback if it is unreachable. */

export type Edition = {
  number: string; // "5.0"
  year: number | null;
  kickoffISO: string | null; // stored with offset; shown in IST
  venue: string | null;
  venueArea: string | null;
  mapUrl: string | null;
  tagline: string | null;
  charityCause: string | null;
  banner: string;
  photo: string;
  isCurrent: boolean;
  /** Results and winners, filled in once entered (phase 5). */
  results: { champion?: string; runnerUp?: string; goldenBoot?: string } | null;
};

export const EDITIONS: Edition[] = [
  { number: "1.0", year: null, kickoffISO: null, venue: null, venueArea: null, mapUrl: null, tagline: null, charityCause: null, banner: "/banners/AC-edition-1.0-banner.png", photo: "/photos/e1.png", isCurrent: false, results: null },
  { number: "2.0", year: null, kickoffISO: null, venue: null, venueArea: null, mapUrl: null, tagline: null, charityCause: null, banner: "/banners/AC-edition-2.0-banner.png", photo: "/photos/e2.png", isCurrent: false, results: null },
  { number: "3.0", year: null, kickoffISO: null, venue: null, venueArea: null, mapUrl: null, tagline: null, charityCause: null, banner: "/banners/AC-edition-3.0-banner.png", photo: "/photos/e3.png", isCurrent: false, results: null },
  { number: "4.0", year: null, kickoffISO: null, venue: null, venueArea: null, mapUrl: null, tagline: null, charityCause: null, banner: "/banners/AC-edition-4.0-banner.png", photo: "/photos/e4.png", isCurrent: false, results: null },
  {
    number: "5.0",
    year: 2027,
    kickoffISO: "2027-01-24T09:00:00+05:30",
    venue: "ClayGrounds By Plaza",
    venueArea: "Naraina Vihar, New Delhi",
    mapUrl: "https://maps.app.goo.gl/HwXiox1c5et4ou7x6",
    tagline: "Play with passion. Give with purpose.",
    charityCause: null, // still needed from the organisers
    banner: "/banners/AC-edition-5.0-banner.png",
    photo: "/photos/e5.png",
    isCurrent: true,
    results: null,
  },
];

export const currentEdition = (): Edition => EDITIONS.find((e) => e.isCurrent) ?? EDITIONS[EDITIONS.length - 1];

export type Settings = typeof SETTINGS;
export type Links = Settings["links"];

export const SETTINGS = {
  teamCap: 16,
  registrationOpen: true,
  /** End time used only for the "add to calendar" link. */
  calendarEndISO: "2027-01-24T18:00:00+05:30",
  twitchChannel: "cac_live" as string | null,
  upiId: "9625706073@pthdfc" as string | null,
  upiQrUrl: "/payment/upi-qr.png" as string | null,
  links: {
    acInstagram: "https://www.instagram.com/dsym_karol_bagh/",
    dsymInstagram: "https://www.instagram.com/dsym_karol_bagh/",
    cacWebsite: "https://calcioac.com/",
    cacInstagram: "https://www.instagram.com/calcio_ac/",
    gallery:
      "https://unimi2013-my.sharepoint.com/:f:/g/personal/precious_prince_studenti_unimi_it/IgBReQNp1Zn0TZ62eFk9TPNGAUxyrWBt7GHbOXCEbWda_os?e=AAfC3r",
  },
  contact: { name: "Shaun Saju", phone: "+918078795729", display: "+91 80787 95729" },
  credit:
    "Illustration style adapted from Lemo-Opuscar by Lemomo (LemoLab), Silkscreen Travel Poster, CC BY-NC 4.0; engine code MIT.",
};

/** A registered team as shown publicly. */
export type Team = { name: string; parish?: string; logo?: string; colours?: [string, string] };

export const waLink = (text: string, phone: string = SETTINGS.contact.phone) =>
  `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;

const gcalStamp = (iso: string) =>
  new Date(iso).toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" }).replace(/[-: ]/g, "").replace(/^(\d{8})(\d{6})$/, "$1T$2");

export function calendarUrl(e: Edition, endISO: string = SETTINGS.calendarEndISO): string | null {
  if (!e.kickoffISO) return null;
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: `Augustine Championship ${e.number}`,
    dates: `${gcalStamp(e.kickoffISO)}/${gcalStamp(endISO)}`,
    ctz: "Asia/Kolkata",
    location: [e.venue?.replace(" By ", ", By "), e.venueArea].filter(Boolean).join(", "),
    details: "6-a-side youth football by DSYM Karol Bagh. Kick-off 9:00 am. Proceeds go to charity.",
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

export const fmtIST = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...opts }).format(new Date(iso));
