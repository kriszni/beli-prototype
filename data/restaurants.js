/*
  Mock local dataset for the Beli search-redesign prototype.
  Restaurant names/addresses are real public places in Evanston + Chicago
  (for realism), but ALL scores, rankings, friend activity, hours, and
  review counts are fabricated for this class prototype — not live data
  from Google Maps or Beli.
*/

const RESTAURANTS = [
  // ---------- EVANSTON ----------
  { id: 1, name: "Found Kitchen & Social House", category: "restaurant", cuisine: ["New American"], neighborhood: "Evanston", address: "1631 Chicago Ave, Evanston, IL", lat: 42.0454, lng: -87.6773, price: 3, score: 8.7, friendsScore: 9.0, recCount: 214, friendRecs: [{ name: "Maya", note: "Best date night spot in Evanston" }, { name: "Jordan", note: "" }], tags: ["Date Night", "Cozy", "Seasonal Menu"], openNow: true, closesAt: "10:00 PM", image: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 2, name: "Oceanique", category: "restaurant", cuisine: ["Seafood", "French"], neighborhood: "Evanston", address: "505 Main St, Evanston, IL", lat: 42.0203, lng: -87.6798, price: 4, score: 9.1, friendsScore: 9.4, recCount: 178, friendRecs: [{ name: "Priya", note: "Splurge-worthy tasting menu" }], tags: ["Fine Dining", "Special Occasion"], openNow: true, closesAt: "9:30 PM", image: "https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 3, name: "Hokkaido Ramen & Robata", category: "restaurant", cuisine: ["Japanese", "Ramen"], neighborhood: "Evanston", address: "620 Davis St, Evanston, IL", lat: 42.0480, lng: -87.6839, price: 2, score: 8.4, friendsScore: 8.1, recCount: 302, friendRecs: [{ name: "Sam", note: "Get the tonkotsu" }, { name: "Ken", note: "" }], tags: ["Ramen", "Quick Bite"], openNow: true, closesAt: "9:00 PM", image: "https://images.unsplash.com/photo-1591814468924-caf88d1232e1?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 4, name: "Lou Malnati's Pizzeria", category: "restaurant", cuisine: ["Pizza", "Italian"], neighborhood: "Evanston", address: "1850 Sherman Ave, Evanston, IL", lat: 42.0499, lng: -87.6827, price: 2, score: 8.2, friendsScore: 8.6, recCount: 540, friendRecs: [{ name: "Ella", note: "Deep dish classic" }], tags: ["Deep Dish", "Group Friendly"], openNow: true, closesAt: "10:00 PM", image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 5, name: "Kabul House", category: "restaurant", cuisine: ["Afghan"], neighborhood: "Evanston", address: "517 Davis St, Evanston, IL", lat: 42.0478, lng: -87.6822, price: 2, score: 8.0, friendsScore: 8.2, recCount: 96, friendRecs: [{ name: "Nora", note: "Underrated gem" }], tags: ["Halal", "Unique"], openNow: false, closesAt: "9:00 PM", image: "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 6, name: "Union Pizzeria", category: "restaurant", cuisine: ["Italian", "Pizza"], neighborhood: "Evanston", address: "1245 Chicago Ave, Evanston, IL", lat: 42.0417, lng: -87.6772, price: 3, score: 8.6, friendsScore: 8.3, recCount: 187, friendRecs: [{ name: "Diego", note: "" }], tags: ["Wood-fired", "Date Night"], openNow: true, closesAt: "10:00 PM", image: "https://images.unsplash.com/photo-1595854341625-f33ee10dbf94?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 7, name: "Smylie Brothers Brewing Co.", category: "bar", cuisine: ["American", "Brewery"], neighborhood: "Evanston", address: "1601 Payne St, Evanston, IL", lat: 42.0522, lng: -87.6885, price: 2, score: 7.6, friendsScore: null, recCount: 145, friendRecs: [], tags: ["Brewery", "Group Friendly"], openNow: true, closesAt: "11:00 PM", image: "https://images.unsplash.com/photo-1436076863939-06870fe779c2?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 8, name: "Peckish Pig", category: "bar", cuisine: ["Gastropub", "American"], neighborhood: "Evanston", address: "623 Howard St, Evanston, IL", lat: 42.0192, lng: -87.6798, price: 2, score: 7.8, friendsScore: 7.9, recCount: 121, friendRecs: [{ name: "Theo", note: "Great beer list" }], tags: ["Gastropub", "Casual"], openNow: true, closesAt: "11:30 PM", image: "https://images.unsplash.com/photo-1546964124-0cce460f38ef?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 9, name: "Cross Rhodes", category: "restaurant", cuisine: ["Greek", "Mediterranean"], neighborhood: "Evanston", address: "913 Church St, Evanston, IL", lat: 42.0480, lng: -87.6889, price: 1, score: 7.9, friendsScore: null, recCount: 133, friendRecs: [], tags: ["Quick Bite", "Casual"], openNow: true, closesAt: "9:00 PM", image: "https://images.unsplash.com/photo-1544378730-8b5104b18790?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 10, name: "Curt's Cafe", category: "restaurant", cuisine: ["American", "Cafe"], neighborhood: "Evanston", address: "2922 Central St, Evanston, IL", lat: 42.0611, lng: -87.7104, price: 1, score: 7.4, friendsScore: null, recCount: 58, friendRecs: [], tags: ["Breakfast", "Community"], openNow: true, closesAt: "3:00 PM", image: "https://images.unsplash.com/photo-1424847651672-bf20a4b0982b?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 11, name: "Backlot Coffee", category: "coffee", cuisine: ["Coffee"], neighborhood: "Evanston", address: "1747 Benson Ave, Evanston, IL", lat: 42.0491, lng: -87.6836, price: 1, score: 8.3, friendsScore: 8.8, recCount: 210, friendRecs: [{ name: "Maya", note: "Best oat milk latte" }], tags: ["Study Spot", "Coffee"], openNow: true, closesAt: "6:00 PM", image: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 12, name: "Colectivo Coffee", category: "coffee", cuisine: ["Coffee"], neighborhood: "Evanston", address: "1731 Sherman Ave, Evanston, IL", lat: 42.0490, lng: -87.6821, price: 1, score: 7.7, friendsScore: null, recCount: 164, friendRecs: [], tags: ["Coffee", "Wifi"], openNow: true, closesAt: "8:00 PM", image: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 13, name: "Photo Booth Evanston", category: "coffee", cuisine: ["Coffee"], neighborhood: "Evanston", address: "1012 Church St, Evanston, IL", lat: 42.0483, lng: -87.6852, price: 1, score: 8.0, friendsScore: null, recCount: 92, friendRecs: [], tags: ["Coffee", "Cozy"], openNow: true, closesAt: "6:00 PM", image: "https://images.unsplash.com/photo-1498804103079-a6351b050096?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 14, name: "Symmetry Coffee & Wine", category: "coffee", cuisine: ["Coffee", "Wine Bar"], neighborhood: "Evanston", address: "611 Main St, Evanston, IL", lat: 42.0201, lng: -87.6801, price: 2, score: 8.5, friendsScore: 8.7, recCount: 88, friendRecs: [{ name: "Priya", note: "Great transition from coffee to wine" }], tags: ["Coffee", "Wine Bar"], openNow: true, closesAt: "10:00 PM", image: "https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 15, name: "Bat 17", category: "bar", cuisine: ["American", "Sports Bar"], neighborhood: "Evanston", address: "1709 Benson Ave, Evanston, IL", lat: 42.0489, lng: -87.6833, price: 2, score: 7.0, friendsScore: null, recCount: 77, friendRecs: [], tags: ["Sports Bar", "Group Friendly"], openNow: true, closesAt: "1:00 AM", image: "https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 16, name: "Tapas Barcelona", category: "restaurant", cuisine: ["Spanish"], neighborhood: "Evanston", address: "1615 Chicago Ave, Evanston, IL", lat: 42.0448, lng: -87.6771, price: 3, score: 8.1, friendsScore: null, recCount: 109, friendRecs: [], tags: ["Small Plates", "Group Friendly"], openNow: true, closesAt: "10:30 PM", image: "https://images.unsplash.com/photo-1515443961218-a51367888e4b?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 17, name: "Edzo's Burger Shop", category: "restaurant", cuisine: ["Burgers", "American"], neighborhood: "Evanston", address: "1571 Sherman Ave, Evanston, IL", lat: 42.0468, lng: -87.6820, price: 1, score: 8.2, friendsScore: 8.5, recCount: 231, friendRecs: [{ name: "Jordan", note: "Best burger in Evanston, easy" }], tags: ["Burgers", "Quick Bite"], openNow: true, closesAt: "9:00 PM", image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 18, name: "Merle's Smokehouse", category: "restaurant", cuisine: ["BBQ"], neighborhood: "Evanston", address: "1727 Benson Ave, Evanston, IL", lat: 42.0492, lng: -87.6835, price: 2, score: 7.5, friendsScore: null, recCount: 84, friendRecs: [], tags: ["BBQ", "Casual"], openNow: true, closesAt: "9:00 PM", image: "https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 19, name: "Hewn Bakery", category: "bakery", cuisine: ["Bakery"], neighborhood: "Evanston", address: "810 Dempster St, Evanston, IL", lat: 42.0417, lng: -87.6892, price: 2, score: 9.0, friendsScore: 9.2, recCount: 156, friendRecs: [{ name: "Nora", note: "The sourdough is worth the trip" }], tags: ["Bakery", "Bread"], openNow: false, closesAt: "3:00 PM", image: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 20, name: "Bennison's Bakery", category: "bakery", cuisine: ["Bakery"], neighborhood: "Evanston", address: "1000 Davis St, Evanston, IL", lat: 42.0481, lng: -87.6844, price: 1, score: 8.4, friendsScore: null, recCount: 198, friendRecs: [], tags: ["Bakery", "Donuts"], openNow: true, closesAt: "6:00 PM", image: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 21, name: "Coco Pazzo Cafe", category: "restaurant", cuisine: ["Italian"], neighborhood: "Evanston", address: "636 Church St, Evanston, IL", lat: 42.0485, lng: -87.6811, price: 2, score: 7.9, friendsScore: null, recCount: 102, friendRecs: [], tags: ["Italian", "Casual"], openNow: true, closesAt: "9:30 PM", image: "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 22, name: "Fonda Isabel", category: "restaurant", cuisine: ["Mexican"], neighborhood: "Evanston", address: "1152 Chicago Ave, Evanston, IL", lat: 42.0412, lng: -87.6774, price: 2, score: 8.0, friendsScore: 8.4, recCount: 118, friendRecs: [{ name: "Diego", note: "Great margaritas" }], tags: ["Mexican", "Margaritas"], openNow: true, closesAt: "10:00 PM", image: "https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 23, name: "Poke Poke Evanston", category: "restaurant", cuisine: ["Poke", "Hawaiian"], neighborhood: "Evanston", address: "1012 Chicago Ave, Evanston, IL", lat: 42.0398, lng: -87.6779, price: 2, score: 7.3, friendsScore: null, recCount: 64, friendRecs: [], tags: ["Poke", "Healthy"], openNow: true, closesAt: "9:00 PM", image: "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 24, name: "Blaze Fast-Fire'd Pizza", category: "restaurant", cuisine: ["Pizza"], neighborhood: "Evanston", address: "1701 Sherman Ave, Evanston, IL", lat: 42.0487, lng: -87.6823, price: 1, score: 6.8, friendsScore: null, recCount: 71, friendRecs: [], tags: ["Pizza", "Quick Bite"], openNow: true, closesAt: "9:00 PM", image: "https://images.unsplash.com/photo-1590947132387-155cc02f3212?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 25, name: "Found Study", category: "coffee", cuisine: ["Coffee", "Wine Bar"], neighborhood: "Evanston", address: "1631 Chicago Ave, Evanston, IL", lat: 42.0453, lng: -87.6774, price: 2, score: 8.1, friendsScore: null, recCount: 74, friendRecs: [], tags: ["Coffee", "Study Spot"], openNow: true, closesAt: "8:00 PM", image: "https://images.unsplash.com/photo-1447933601403-0c6688de566e?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 26, name: "Trattoria Demi", category: "restaurant", cuisine: ["Italian"], neighborhood: "Evanston", address: "1571 Maple Ave, Evanston, IL", lat: 42.0463, lng: -87.6813, price: 3, score: 8.3, friendsScore: null, recCount: 90, friendRecs: [], tags: ["Italian", "Cozy"], openNow: true, closesAt: "9:30 PM", image: "https://images.unsplash.com/photo-1481931098730-318b6f776db0?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 27, name: "Sweet Diplomacy", category: "dessert", cuisine: ["Dessert", "Ice Cream"], neighborhood: "Evanston", address: "812 Church St, Evanston, IL", lat: 42.0484, lng: -87.6828, price: 1, score: 8.6, friendsScore: 9.0, recCount: 143, friendRecs: [{ name: "Ella", note: "Best cookies downtown" }], tags: ["Dessert", "Cookies"], openNow: true, closesAt: "9:00 PM", image: "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 28, name: "Zentli", category: "restaurant", cuisine: ["Mexican"], neighborhood: "Evanston", address: "1571 Chicago Ave, Evanston, IL", lat: 42.0465, lng: -87.6776, price: 3, score: 8.7, friendsScore: 9.1, recCount: 61, friendRecs: [{ name: "Sam", note: "Incredible mole" }], tags: ["Mexican", "Date Night"], openNow: true, closesAt: "9:30 PM", image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 29, name: "Ward Eight", category: "bar", cuisine: ["Cocktail Bar"], neighborhood: "Evanston", address: "629 Howard St, Evanston, IL", lat: 42.0191, lng: -87.6800, price: 3, score: 8.0, friendsScore: null, recCount: 55, friendRecs: [], tags: ["Cocktails", "Speakeasy"], openNow: true, closesAt: "1:00 AM", image: "https://images.unsplash.com/photo-1470337458703-46ad1756a187?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 30, name: "Zao Asian Cafe", category: "restaurant", cuisine: ["Asian Fusion"], neighborhood: "Evanston", address: "630 Davis St, Evanston, IL", lat: 42.0479, lng: -87.6840, price: 1, score: 6.9, friendsScore: null, recCount: 48, friendRecs: [], tags: ["Quick Bite", "Casual"], openNow: true, closesAt: "9:00 PM", image: "https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=480&h=320&q=60" },

  // ---------- CHICAGO ----------
  { id: 31, name: "Girl & the Goat", category: "restaurant", cuisine: ["New American"], neighborhood: "West Loop, Chicago", address: "809 W Randolph St, Chicago, IL", lat: 41.8846, lng: -87.6484, price: 4, score: 9.2, friendsScore: 9.3, recCount: 612, friendRecs: [{ name: "Theo", note: "Book weeks ahead" }], tags: ["Trendy", "Small Plates"], openNow: true, closesAt: "10:00 PM", image: "https://images.unsplash.com/photo-1544148103-0773bf10d330?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 32, name: "Au Cheval", category: "restaurant", cuisine: ["Burgers", "American"], neighborhood: "West Loop, Chicago", address: "800 W Randolph St, Chicago, IL", lat: 41.8845, lng: -87.6480, price: 2, score: 8.9, friendsScore: 8.7, recCount: 730, friendRecs: [{ name: "Ken", note: "Worth the wait" }], tags: ["Burgers", "Iconic"], openNow: true, closesAt: "12:00 AM", image: "https://images.unsplash.com/photo-1571091718767-18b5b1457add?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 33, name: "Alinea", category: "restaurant", cuisine: ["Fine Dining"], neighborhood: "Lincoln Park, Chicago", address: "1723 N Halsted St, Chicago, IL", lat: 41.9139, lng: -87.6485, price: 4, score: 9.6, friendsScore: null, recCount: 289, friendRecs: [], tags: ["Fine Dining", "Tasting Menu"], openNow: true, closesAt: "9:00 PM", image: "https://images.unsplash.com/photo-1550966871-3ed3cdb5ed0c?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 34, name: "Pequod's Pizza", category: "restaurant", cuisine: ["Pizza"], neighborhood: "Lincoln Park, Chicago", address: "2207 N Clybourn Ave, Chicago, IL", lat: 41.9223, lng: -87.6612, price: 2, score: 8.5, friendsScore: null, recCount: 401, friendRecs: [], tags: ["Deep Dish", "Casual"], openNow: true, closesAt: "12:00 AM", image: "https://images.unsplash.com/photo-1548369937-47519962c11a?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 35, name: "Portillo's", category: "restaurant", cuisine: ["Hot Dogs", "American"], neighborhood: "River North, Chicago", address: "100 W Ontario St, Chicago, IL", lat: 41.8933, lng: -87.6296, price: 1, score: 7.6, friendsScore: null, recCount: 588, friendRecs: [], tags: ["Chicago Classic", "Quick Bite"], openNow: true, closesAt: "11:00 PM", image: "https://images.unsplash.com/photo-1612392062631-94dd858cba88?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 36, name: "Kuma's Corner", category: "restaurant", cuisine: ["Burgers", "American"], neighborhood: "Avondale, Chicago", address: "2900 W Belmont Ave, Chicago, IL", lat: 41.9391, lng: -87.7008, price: 2, score: 8.3, friendsScore: 8.0, recCount: 276, friendRecs: [{ name: "Nora", note: "Metal bar with great burgers" }], tags: ["Burgers", "Metal Bar"], openNow: true, closesAt: "1:00 AM", image: "https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 37, name: "Xoco", category: "restaurant", cuisine: ["Mexican"], neighborhood: "River North, Chicago", address: "449 N Clark St, Chicago, IL", lat: 41.8905, lng: -87.6311, price: 2, score: 8.1, friendsScore: null, recCount: 199, friendRecs: [], tags: ["Mexican", "Quick Bite"], openNow: true, closesAt: "9:00 PM", image: "https://images.unsplash.com/photo-1613514785940-daed07799d9b?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 38, name: "The Purple Pig", category: "restaurant", cuisine: ["Mediterranean"], neighborhood: "Streeterville, Chicago", address: "500 N Michigan Ave, Chicago, IL", lat: 41.8907, lng: -87.6244, price: 3, score: 8.4, friendsScore: null, recCount: 244, friendRecs: [], tags: ["Small Plates", "Wine"], openNow: true, closesAt: "11:00 PM", image: "https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 39, name: "Lou Mitchell's", category: "restaurant", cuisine: ["Breakfast", "American"], neighborhood: "West Loop, Chicago", address: "565 W Jackson Blvd, Chicago, IL", lat: 41.8781, lng: -87.6410, price: 1, score: 8.0, friendsScore: null, recCount: 312, friendRecs: [], tags: ["Breakfast", "Classic"], openNow: true, closesAt: "3:00 PM", image: "https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=480&h=320&q=60" },
  { id: 40, name: "RPM Italian", category: "restaurant", cuisine: ["Italian"], neighborhood: "River North, Chicago", address: "52 W Illinois St, Chicago, IL", lat: 41.8906, lng: -87.6296, price: 4, score: 8.6, friendsScore: 8.9, recCount: 167, friendRecs: [{ name: "Priya", note: "Great for groups" }], tags: ["Upscale", "Date Night"], openNow: true, closesAt: "11:00 PM", image: "https://images.unsplash.com/photo-1607330289024-1535c6b4e1c1?auto=format&fit=crop&w=480&h=320&q=60" },
];

const FRIENDS = [
  { name: "Maya", handle: "@mayaeats", matchPct: 91 },
  { name: "Jordan", handle: "@jordanjams", matchPct: 84 },
  { name: "Priya", handle: "@priyaplates", matchPct: 88 },
  { name: "Sam", handle: "@samsavors", matchPct: 76 },
  { name: "Ken", handle: "@kenkitchens", matchPct: 80 },
  { name: "Ella", handle: "@ellaeats", matchPct: 93 },
  { name: "Nora", handle: "@noranoms", matchPct: 71 },
  { name: "Diego", handle: "@diegodines", matchPct: 85 },
  { name: "Theo", handle: "@theotastes", matchPct: 79 },
];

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

// Pools used to fabricate "what other Beli users think" reviews and
// friend-review metadata (likes/timestamps) at render time, deterministically
// per restaurant so the same page always shows the same fake reviews.
const COMMUNITY_USERS = [
  { name: "Alex Rivera", handle: "@alexr_eats" },
  { name: "Jamie Chen", handle: "@jamiechews" },
  { name: "Morgan Blake", handle: "@morganbites" },
  { name: "Taylor Nguyen", handle: "@ttastes" },
  { name: "Casey Wolf", handle: "@caseyeatschi" },
  { name: "Riley Osei", handle: "@rileyroams" },
  { name: "Sydney Marsh", handle: "@sydcravings" },
  { name: "Devon Park", handle: "@devondines" },
  { name: "Harper Lin", handle: "@harpereats312" },
  { name: "Quinn Ahmadi", handle: "@quinnnoms" },
];

const COMMUNITY_NOTES = [
  "Solid pick, would come back with a group.",
  "A little overhyped but still enjoyed it.",
  "Service was slow but the food made up for it.",
  "Great value for the price, no complaints.",
  "One of my new go-tos in the area.",
  "Good but not life-changing — worth one visit.",
  "Loved the vibe, will be back for a special occasion.",
  "Portions were smaller than I expected for the price.",
  "Exactly what I wanted, hit the spot.",
  "Perfect for a weeknight, easy to get a table.",
  "Better than I expected going in.",
  "Solid, but there are better options nearby.",
];

const TIME_AGO_POOL = ["2 days ago", "Last week", "3 weeks ago", "Monday", "Wednesday", "Last month", "2 months ago", "Yesterday"];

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

const CATEGORY_META = {
  restaurant: { label: "Restaurants", icon: "🍽️" },
  bar: { label: "Bars", icon: "🍸" },
  coffee: { label: "Coffee & Tea", icon: "☕" },
  bakery: { label: "Bakeries", icon: "🥐" },
  dessert: { label: "Dessert", icon: "🍨" },
};
