// Public settings — safe to publish. NEVER put the service_role or secret key here.
// Supabase → Project Settings → API: copy the Project URL and the anon / publishable key.
export const SUPABASE_URL = "https://lksehgptrmrpeoluiusq.supabase.co";
export const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxrc2VoZ3B0cm1ycGVvbHVpdXNxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2NzQyMzQsImV4cCI6MjExMjI1MDIzNH0.Ti6NljPomupvrCNB_PttpM6mFb54A1bL50QxEbQ1LRs";
export const BUCKET = "wedding-photos";

// The event the main link opens (the QR code points to the site's main address).
// A link with ?event=other-slug still works for another event.
export const EVENT_SLUG = "gabriel-justine";

// Shown on the guest page, pickup screen and table card.
export const BRAND = {
  names: "Gabriel & Justine",
  date: "January 9, 2027",   // leave empty "" to hide
};

// Small invitation at the bottom of the guest page. Leave `link` empty to hide it.
// link can be a Messenger / Instagram / WhatsApp link, or "tel:+639…" to call.
export const CTA = {
  title: "Want a photo booth like this?",
  text: "Instant prints for weddings, birthdays and events.",
  button: "Message Gabriel on Messenger",
  link: "",   // paste your Messenger link here, e.g. "https://m.me/your.username"
};
