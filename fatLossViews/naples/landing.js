import "./naplesLandingVersion.js";

const calendar = new URL(document.querySelector("#calendar-link").href);
const dialog = document.querySelector("dialog");
const frame = dialog.querySelector("iframe");
const directLink = document.querySelector("#external");
const campaign = new URLSearchParams(location.search);
for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
  if (campaign.has(key)) calendar.searchParams.set(key, campaign.get(key));
}
directLink.href = calendar.href;

// The newspaper cohort closes at midnight in Naples. Keep the general call available.
const cohortClosed = Date.now() >= Date.parse("2027-01-01T00:00:00-05:00");
for (const note of document.querySelectorAll("[data-cohort]")) {
  note.hidden = cohortClosed;
}

let placement;
let booked = false;
const mobileBooking = document.querySelector(".mobile-booking");
// The fixed bar fills the gaps between in-page buttons without moving the letter.
const visibleActions = new Set();
const actionObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting && entry.intersectionRatio >= 0.4) visibleActions.add(entry.target);
    else visibleActions.delete(entry.target);
  }
  mobileBooking.hidden = booked || visibleActions.size > 0;
}, { threshold: [0, 0.4, 1] });
for (const action of document.querySelectorAll("main .book, footer")) {
  actionObserver.observe(action);
}

function track(event, source = placement) {
  window.gtag?.("event", event, {
    form_name: "naples_consultation",
    placement: source,
    copy_variant: document.documentElement.dataset.copy,
  });
}

for (const link of document.querySelectorAll("[data-book]")) {
  link.href = calendar.href;
  link.addEventListener("click", (event) => {
    placement = link.dataset.book;
    track("naples_booking_click");
    if (!dialog.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!frame.hasAttribute("src")) {
      const embed = new URL(calendar);
      embed.searchParams.set("embed_domain", location.hostname);
      embed.searchParams.set("embed_type", "Inline");
      frame.src = embed.href;
    }
    dialog.showModal();
  });
}

directLink.addEventListener("click", () => track("naples_direct_calendar"));
for (const link of document.querySelectorAll("[data-contact]")) {
  link.addEventListener("click", () => track("naples_email_click", dialog.open ? "calendar" : link.closest("section").id));
}

// Only count a confirmed appointment from this embed. Never forward invitee details.
window.addEventListener("message", (event) => {
  if (event.origin !== calendar.origin || event.source !== frame.contentWindow || booked) return;
  if (event.data?.event === "calendly.date_and_time_selected") track("naples_time_selected");
  if (event.data?.event === "calendly.event_scheduled") {
    booked = true;
    mobileBooking.hidden = true;
    track("naples_call_booked");
  }
});
