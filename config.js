// Public settings — safe to publish. NEVER put the service_role or secret key here.
// Supabase → Project Settings → API: copy the Project URL and the anon / publishable key.
export const SUPABASE_URL = "https://lksehgptrmrpeoluiusq.supabase.co";
export const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxrc2VoZ3B0cm1ycGVvbHVpdXNxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2NzQyMzQsImV4cCI6MjExMjI1MDIzNH0.Ti6NljPomupvrCNB_PttpM6mFb54A1bL50QxEbQ1LRs";
export const BUCKET = "wedding-photos";

// The event the site's main address opens. Other events use ?event=their-slug
// (the control panel's QR code and links add it for you).
export const EVENT_SLUG = "gabriel-justine";

// Look of each event on the guest page, pickup screen and table card.
//  theme: "navy" (G&J) or "christmas" (green & gold)
//  logo: picture at the top (webp for pages, png for the printable card)
export const EVENTS = {
  "gabriel-justine": {
    title: "Gabriel & Justine",
    kicker: "Photo booth",
    date: "January 9, 2027",
    theme: "navy",
    logo: "assets/monogram.webp",
    logoPng: "assets/monogram.png",
    cardTitle: "Print your moment",
  },
  "hermosa-christmas": {
    title: "Hermosa 1st Ward",
    kicker: "Christmas party · Photo booth",
    date: "December 18, 2026",
    theme: "christmas",
    logo: "assets/xmas-emblem.webp",
    logoPng: "assets/xmas-emblem.png",
    cardTitle: "Print your moment",
  },
};

/** Look for an event; unknown events get a plain version with the event's own name. */
export function brandFor(slug) {
  return EVENTS[slug] || { title: "", kicker: "Photo booth", date: "", theme: "navy", logo: "", logoPng: "", cardTitle: "Print your moment" };
}

// Kept for older pages.
export const BRAND = { names: EVENTS[EVENT_SLUG]?.title || "", date: EVENTS[EVENT_SLUG]?.date || "" };

// Small invitation at the bottom of the guest page. Leave `link` empty to hide it.
// link can be a Messenger link like "https://m.me/your.username".
export const CTA = {
  title: "Want a photo booth like this?",
  text: "Instant prints for weddings, birthdays and events.",
  button: "Message Gabriel on Messenger",
  link: "",
};
