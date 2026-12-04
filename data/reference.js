/*
  Static reference data and small helpers.

  Restaurants, users, ratings, feed posts and featured lists are NOT here any more:
  they live in the SQLite database (db/beli.db) and arrive through the API
  (see server.py and js/store.js). All names/addresses in the database are real
  public places or invented placeholders; every score, vote and review is fabricated.
*/

// Neighborhood/location search targets — used for the location picker and as
// reference points for the fake "distance from you" calculation.
const NEIGHBORHOODS = [
  { name: "Chicago, IL", lat: 41.8781, lng: -87.6298 },
  { name: "Evanston, IL", lat: 42.0451, lng: -87.6877 },
  { name: "Rogers Park, Chicago", lat: 42.0095, lng: -87.6694 },
  { name: "Lincoln Park, Chicago", lat: 41.9214, lng: -87.6513 },
  { name: "West Loop, Chicago", lat: 41.8849, lng: -87.6485 },
  { name: "River North, Chicago", lat: 41.8919, lng: -87.6338 },
  { name: "Streeterville, Chicago", lat: 41.8930, lng: -87.6220 },
  { name: "Wicker Park, Chicago", lat: 41.9088, lng: -87.6773 },
  { name: "Andersonville, Chicago", lat: 41.9767, lng: -87.6692 },
  { name: "Avondale, Chicago", lat: 41.9391, lng: -87.7108 },
];

const USER_LOCATION = NEIGHBORHOODS[0]; // default: Chicago

function seedFromString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

function getScoreColor(score) {
  if (score == null) return "score-none";
  if (score >= 8.0) return "score-green";
  if (score >= 6.5) return "score-yellow";
  return "score-red";
}

function haversineMiles(lat1, lng1, lat2, lng2) {
  const R = 3958.8; // miles
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDistance(miles) {
  if (miles < 0.1) return "< 0.1 mi";
  return `${miles.toFixed(1)} mi`;
}

// Bakeries, dessert shops and coffee/tea places are one category; keywords tell them apart.
const CATEGORY_META = {
  restaurant: { label: "Restaurants", icon: "🍽️" },
  bar: { label: "Bars", icon: "🍸" },
  cafe: { label: "Cafés & Sweets", icon: "☕" },
};

const CATEGORY_ONE = { restaurant: "Restaurant", bar: "Bar", cafe: "Café" };

// The keyword chips in Find by feel change their heading to words that fit the kind of place.
const KEYWORD_SECTION = {
  all: { title: "Cuisine & keywords", hint: "" },
  restaurant: { title: "Cuisine", hint: "" },
  bar: { title: "Drinks & style", hint: "" },
  cafe: { title: "Coffee, tea & treats", hint: "" },
};

// "2 minutes ago", "3 hours ago", "Yesterday", "5 days ago"
function timeAgoFromMinutes(min) {
  if (min < 1) return "Just now";
  if (min < 60) return `${min} minute${min === 1 ? "" : "s"} ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "Yesterday" : `${d} days ago`;
}
function timeAgoFromUnix(sec) {
  return timeAgoFromMinutes(Math.max(0, Math.round((Date.now() / 1000 - sec) / 60)));
}
