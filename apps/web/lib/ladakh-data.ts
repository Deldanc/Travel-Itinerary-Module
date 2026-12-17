export type HotelCategory = "3_star" | "4_star" | "5_star";
export type MealPlan = "EP" | "CP" | "MAP" | "AP";
export type VehicleType = "innova" | "crysta" | "xylo" | "ertiga" | "eeco_van" | "tempo_traveller" | "force_urbania";

export const mealPlanLabels: Record<MealPlan, string> = {
  EP: "Room only",
  CP: "Breakfast",
  MAP: "Breakfast + dinner",
  AP: "All meals"
};

export const mealPlanAddons: Record<MealPlan, number> = {
  EP: 0,
  CP: 700,
  MAP: 1600,
  AP: 2600
};

export const ladakhDestinationCards = [
  {
    title: "Nubra Valley",
    subtitle: "Spend the night where the dunes meet the Himalayas.",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/5_Nubra_valley.jpg?width=700"
  },
  {
    title: "Pangong Lake",
    subtitle: "Wake up beside Ladakh's highest blue horizon.",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Pangong%20Lake%2C%20Ladakh%20valley.jpg?width=700"
  },
  {
    title: "Shanti Stupa",
    subtitle: "Plan Leh evenings around acclimatization and sunset.",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Shanti%20Stupa%2C%20Leh.jpg?width=700"
  },
  {
    title: "Diskit Monastery",
    subtitle: "Keep Nubra sightseeing close to the overnight halt.",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Monk%20at%20Diskit%20Gompa.jpg?width=700"
  }
] as const;

export const ladakhHotels = [
  {
    id: "grand-dragon-leh",
    name: "The Grand Dragon Ladakh",
    location: "Leh",
    routeArea: "Leh town",
    address: "Old Road, close to Leh market",
    category: "5_star",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Leh%20Palace%20and%20Leh%20town.jpg?width=900",
    baseRate: 18500,
    qualityScore: 9.2,
    qualityLabel: "Premium",
    reviewNote: "Best for luxury clients needing comfort on acclimatization days.",
    distanceNote: "Convenient for Shanti Stupa, Leh Palace, Leh market, and airport transfers.",
    convenience: "Ideal first and last night base in Leh.",
    bestFor: "Luxury couples, families, senior travellers",
    amenities: ["Heating", "Restaurant", "Airport access", "Oxygen support"],
    mealPlans: ["CP", "MAP", "AP"],
    roomTypes: ["Double", "Suite", "Extra Bed"],
    supplier: "Grand Dragon Reservations",
    supplierContact: "+91 98XXXXXX01",
    availabilityStatus: "On request",
    nearbyAttractions: ["Leh Market", "Shanti Stupa", "Leh Palace"],
    cancellationPolicy: "Free cancellation until 14 days before arrival; supplier charges apply after that.",
    paymentTerms: "50% advance to block rooms, balance before check-in.",
    agencyMargin: 12,
    seasonalRates: { offSeason: 14500, standard: 18500, peak: 24000 }
  },
  {
    id: "bodhi-tree-leh",
    name: "The Bodhi Tree Ladakh",
    location: "Leh",
    routeArea: "Leh town",
    address: "Upper Karzoo, Leh",
    category: "4_star",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Shanti%20Stupa%2C%20Leh.jpg?width=900",
    baseRate: 9800,
    qualityScore: 8.9,
    qualityLabel: "Balanced",
    reviewNote: "Strong agency pick for service, views, and city access.",
    distanceNote: "Good for Leh sightseeing without long internal transfers.",
    convenience: "Works well before Nubra or Pangong departures.",
    bestFor: "Families, small groups, honeymooners",
    amenities: ["Heating", "Restaurant", "Parking", "Mountain view"],
    mealPlans: ["EP", "CP", "MAP"],
    roomTypes: ["Double", "Triple", "Extra Bed"],
    supplier: "Bodhi Tree Sales Desk",
    supplierContact: "+91 94XXXXXX32",
    availabilityStatus: "Available on allocation",
    nearbyAttractions: ["Shanti Stupa", "Leh Market", "Tsemo Castle"],
    cancellationPolicy: "7-day cancellation for standard season; stricter in peak dates.",
    paymentTerms: "30% advance, balance before guest arrival.",
    agencyMargin: 15,
    seasonalRates: { offSeason: 7600, standard: 9800, peak: 12800 }
  },
  {
    id: "ladakh-residency",
    name: "Hotel Ladakh Residency",
    location: "Leh",
    routeArea: "Leh town",
    address: "Changspa Road, Leh",
    category: "3_star",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Leh%20market%2C%20Ladakh.jpg?width=900",
    baseRate: 5200,
    qualityScore: 8.4,
    qualityLabel: "Reliable",
    reviewNote: "Good value base for budget-conscious Ladakh trips.",
    distanceNote: "Near Leh local sightseeing and restaurants.",
    convenience: "Use for acclimatization, not for Nubra or Pangong overnight.",
    bestFor: "Budget families, student groups",
    amenities: ["Restaurant", "Parking", "Wi-Fi", "Hot water"],
    mealPlans: ["EP", "CP", "MAP"],
    roomTypes: ["Double", "Triple", "Extra Bed"],
    supplier: "Ladakh Residency Front Office",
    supplierContact: "+91 88XXXXXX11",
    availabilityStatus: "Usually available",
    nearbyAttractions: ["Changspa", "Leh Market", "Shanti Stupa"],
    cancellationPolicy: "Free cancellation until 5 days before arrival.",
    paymentTerms: "Pay at hotel for small groups; advance for groups.",
    agencyMargin: 18,
    seasonalRates: { offSeason: 3900, standard: 5200, peak: 6900 }
  },
  {
    id: "lchang-nang-nubra",
    name: "Lchang Nang Retreat",
    location: "Nubra",
    routeArea: "Sumur / Nubra Valley",
    address: "Sumur, Nubra Valley",
    category: "4_star",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/5_Nubra_valley.jpg?width=900",
    baseRate: 12500,
    qualityScore: 9.1,
    qualityLabel: "Route smart",
    reviewNote: "Keeps guests inside Nubra instead of returning to Leh.",
    distanceNote: "Practical for Diskit Monastery, Maitreya Buddha, Hunder dunes, and Sumur.",
    convenience: "Correct overnight halt after crossing Khardung La.",
    bestFor: "Couples, premium FIT, soft adventure",
    amenities: ["Heating", "Restaurant", "Garden", "Bonfire"],
    mealPlans: ["CP", "MAP", "AP"],
    roomTypes: ["Double", "Suite", "Extra Bed"],
    supplier: "Nubra Retreat Supplier Desk",
    supplierContact: "+91 99XXXXXX45",
    availabilityStatus: "Check before quote",
    nearbyAttractions: ["Sumur", "Diskit", "Hunder dunes"],
    cancellationPolicy: "Non-refundable for blackout dates; otherwise 10-day policy.",
    paymentTerms: "50% advance required for room block.",
    agencyMargin: 14,
    seasonalRates: { offSeason: 9800, standard: 12500, peak: 15800 }
  },
  {
    id: "stone-hedge-nubra",
    name: "Stone Hedge Ladakh",
    location: "Nubra",
    routeArea: "Hunder / Nubra Valley",
    address: "Hunder, near sand dunes",
    category: "5_star",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Hunder%2C%20Nubra%20Valley.jpg?width=900",
    baseRate: 16800,
    qualityScore: 9.0,
    qualityLabel: "Luxury camp",
    reviewNote: "Best when Nubra needs to feel special, not just functional.",
    distanceNote: "Close to Hunder dunes and Diskit side sightseeing.",
    convenience: "Avoids unsafe same-day Leh-Nubra-Leh routing.",
    bestFor: "Luxury families, honeymooners",
    amenities: ["Premium tents", "Restaurant", "Heating", "Private sit-out"],
    mealPlans: ["MAP", "AP"],
    roomTypes: ["Double", "Suite", "Extra Bed"],
    supplier: "Stone Hedge Sales",
    supplierContact: "+91 97XXXXXX20",
    availabilityStatus: "Limited rooms",
    nearbyAttractions: ["Hunder dunes", "Diskit Monastery", "Maitreya Buddha"],
    cancellationPolicy: "14-day cancellation; full charge for no-show.",
    paymentTerms: "50% advance, full payment before check-in.",
    agencyMargin: 12,
    seasonalRates: { offSeason: 13200, standard: 16800, peak: 21500 }
  },
  {
    id: "pangong-sarai",
    name: "Pangong Sarai Camp",
    location: "Pangong",
    routeArea: "Spangmik / Pangong Tso",
    address: "Near Pangong Lake viewpoints",
    category: "4_star",
    imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Pangong%20Lake%2C%20Ladakh%20valley.jpg?width=900",
    baseRate: 11800,
    qualityScore: 8.7,
    qualityLabel: "Lake halt",
    reviewNote: "Use when the plan includes Pangong sunset or sunrise.",
    distanceNote: "Near lake viewpoints; do not keep guests overnight in Leh for Pangong day.",
    convenience: "Correct halt for Pangong route days.",
    bestFor: "Families, photographers, couples",
    amenities: ["Camp stay", "Meals", "Lake access", "Power backup"],
    mealPlans: ["MAP", "AP"],
    roomTypes: ["Double", "Triple", "Extra Bed"],
    supplier: "Pangong Camp Desk",
    supplierContact: "+91 96XXXXXX72",
    availabilityStatus: "Seasonal",
    nearbyAttractions: ["Pangong Tso", "Spangmik", "Lukung"],
    cancellationPolicy: "Weather/road disruption handled by supplier policy; otherwise 10-day cancellation.",
    paymentTerms: "Advance required in peak season.",
    agencyMargin: 16,
    seasonalRates: { offSeason: 8800, standard: 11800, peak: 14800 }
  }
] as const;

export const ladakhVehicles = [
  { type: "ertiga", name: "Ertiga", seats: 4, luggage: "2 medium bags", driverAllowance: 900, dailyLimit: "Local Leh / light routes", baseRate: 5200, permits: "Standard road entries", recommendedFor: "2-3 guests with light luggage", imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Suzuki%20Ertiga.jpg?width=500" },
  { type: "innova", name: "Innova", seats: 5, luggage: "3 medium bags", driverAllowance: 1000, dailyLimit: "Leh, Nubra, Pangong", baseRate: 6200, permits: "ILP route copies where applicable", recommendedFor: "4-5 guests on standard Ladakh routes", imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Toyota%20Innova%20front.jpg?width=500" },
  { type: "crysta", name: "Innova Crysta", seats: 5, luggage: "3-4 medium bags", driverAllowance: 1200, dailyLimit: "Premium Leh-Nubra-Pangong routes", baseRate: 7800, permits: "ILP route copies where applicable", recommendedFor: "4 guests wanting more comfort", imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Toyota%20Innova%20Crysta.jpg?width=500" },
  { type: "xylo", name: "Xylo", seats: 5, luggage: "3 medium bags", driverAllowance: 1000, dailyLimit: "Budget SUV routes", baseRate: 6200, permits: "ILP route copies where applicable", recommendedFor: "Budget SUV replacement where available", imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Mahindra%20Xylo.jpg?width=500" },
  { type: "eeco_van", name: "Eeco Van", seats: 6, luggage: "Limited luggage", driverAllowance: 700, dailyLimit: "Airport/local transfers", baseRate: 4300, permits: "Local only", recommendedFor: "Short transfers, not high-pass comfort trips", imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Maruti%20Suzuki%20Eeco.jpg?width=500" },
  { type: "tempo_traveller", name: "Tempo Traveller", seats: 10, luggage: "Group luggage", driverAllowance: 1500, dailyLimit: "Group departures", baseRate: 11500, permits: "Group permit copies where applicable", recommendedFor: "8-10 guests and fixed departures", imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Force%20Traveller.jpg?width=500" },
  { type: "force_urbania", name: "Force Urbania", seats: 12, luggage: "Group luggage", driverAllowance: 1800, dailyLimit: "Premium group departures", baseRate: 14500, permits: "Group permit copies where applicable", recommendedFor: "Premium 9-12 guest groups", imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Force%20Urbania.jpg?width=500" }
] as const;

export const ladakhGuides = [
  { name: "Tsering Angchuk", languages: ["English", "Hindi", "Ladakhi"], phone: "+91 98XXXXXX21", routes: ["Leh", "Sham Valley", "Monasteries"], dailyFee: 2500, availability: "Available", licenseNumber: "LDK-GD-1021", experience: "8 years" },
  { name: "Stanzin Dolma", languages: ["English", "Hindi"], phone: "+91 94XXXXXX78", routes: ["Leh heritage", "Customer assistance"], dailyFee: 2800, availability: "On request", licenseNumber: "LDK-GD-1188", experience: "6 years" },
  { name: "Rigzin Namgyal", languages: ["Hindi", "Ladakhi"], phone: "+91 99XXXXXX44", routes: ["Nubra", "Pangong", "Tso Moriri"], dailyFee: 3200, availability: "Confirm 48h prior", licenseNumber: "LDK-GD-0944", experience: "10 years" }
] as const;

export const ladakhActivities = [
  { name: "Camel Safari", supplier: "Hunder camel cooperative", location: "Hunder, Nubra", price: 700, duration: "20-30 minutes", ageLimit: "Children with guardian", cancellationTerms: "Weather/queue dependent" },
  { name: "ATV Ride", supplier: "Nubra adventure desk", location: "Hunder dunes", price: 1800, duration: "20 minutes", ageLimit: "16+ recommended", cancellationTerms: "Same-day cancellation charge may apply" },
  { name: "River Rafting", supplier: "Nimmu rafting operator", location: "Nimmu / Zanskar confluence", price: 2200, duration: "2-3 hours", ageLimit: "12+ and fitness dependent", cancellationTerms: "Subject to water/weather conditions" },
  { name: "Monastery Tour", supplier: "Local guide roster", location: "Shey, Thiksey, Hemis", price: 2500, duration: "Half day", ageLimit: "All ages", cancellationTerms: "Guide fee applies once assigned" },
  { name: "Stargazing", supplier: "Camp supplier", location: "Pangong / Hanle", price: 1500, duration: "1 hour", ageLimit: "All ages", cancellationTerms: "Weather dependent" },
  { name: "Bonfire", supplier: "Camp/hotel supplier", location: "Nubra / Pangong", price: 2500, duration: "Evening", ageLimit: "All ages", cancellationTerms: "Supplier confirmation required" },
  { name: "Bike Rental", supplier: "Leh bike rental partner", location: "Leh", price: 1800, duration: "Per day", ageLimit: "Valid driving license required", cancellationTerms: "Fuel/damage extra" }
] as const;

export const ladakhPermitRoutes = [
  { area: "Nubra Valley", needsPermit: true, permitCost: 800, documents: ["Photo ID/passport", "Nationality", "Travel dates", "Route plan"], advisory: "Check Khardung La road before movement.", backupRoute: "Stay in Leh and move next morning if pass is closed." },
  { area: "Pangong Tso", needsPermit: true, permitCost: 800, documents: ["Photo ID/passport", "Nationality", "Travel dates", "Route plan"], advisory: "Check Chang La/Shyok road and camp availability.", backupRoute: "Return to Leh or reroute via Sham Valley." },
  { area: "Tso Moriri", needsPermit: true, permitCost: 900, documents: ["Photo ID/passport", "Nationality", "Travel dates", "Route plan"], advisory: "High-altitude night; avoid without acclimatization.", backupRoute: "Use Leh buffer night or Sham Valley." },
  { area: "Leh local", needsPermit: false, permitCost: 0, documents: ["Guest contact", "Hotel voucher"], advisory: "Use first day for acclimatization.", backupRoute: "Reduce sightseeing if flight arrives late." }
] as const;

export const ladakhPackages = [
  { name: "Classic Leh 4N/5D", nights: 4, days: 5, route: ["Leh", "Sham Valley", "Nubra", "Leh"], estimatedCost: 31800, inclusions: ["3-star MAP hotels", "Innova", "Airport transfers", "Basic permits"] },
  { name: "Nubra Pangong 5N/6D", nights: 5, days: 6, route: ["Leh", "Sham Valley", "Nubra", "Pangong", "Leh"], estimatedCost: 42800, inclusions: ["3-star/MAP camps", "Innova", "Nubra/Pangong permit checks", "Driver allowance"] },
  { name: "Premium Ladakh 6N/7D", nights: 6, days: 7, route: ["Leh", "Sham Valley", "Nubra", "Pangong", "Leh"], estimatedCost: 68500, inclusions: ["4-star MAP hotels", "Crysta", "Guide add-on", "Activities optional"] }
] as const;

export function recommendedVehicleForGuests(guests: number): VehicleType {
  if (guests <= 3) return "ertiga";
  if (guests <= 4) return "crysta";
  if (guests <= 6) return "innova";
  if (guests <= 10) return "tempo_traveller";
  return "force_urbania";
}
