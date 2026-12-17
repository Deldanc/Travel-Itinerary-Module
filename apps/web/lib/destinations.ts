export type DestinationSuggestion = {
  name: string;
  country: string;
  region: string;
  bestFor: string;
  bestSeason: string;
  budgetHint: string;
  hotels: string[];
  highlights: string[];
};

export const destinationSuggestions: DestinationSuggestion[] = [
  {
    name: "Leh Ladakh",
    country: "India",
    region: "Ladakh",
    bestFor: "mountains, monasteries, road trips, adventure",
    bestSeason: "May to September",
    budgetHint: "INR 35k-90k per person for 5-7 days",
    hotels: ["The Grand Dragon Ladakh", "Hotel Ladakh Residency", "The Bodhi Tree Ladakh"],
    highlights: ["Shanti Stupa", "Leh Palace", "Nubra Valley", "Pangong Tso", "Thiksey Monastery"]
  },
  {
    name: "Kashmir",
    country: "India",
    region: "Jammu and Kashmir",
    bestFor: "honeymoon, family holidays, snow, scenic valleys",
    bestSeason: "March to October, December to February for snow",
    budgetHint: "INR 30k-85k per person for 5-6 days",
    hotels: ["The Khyber Himalayan Resort", "Vivanta Dal View", "Mascot Houseboats"],
    highlights: ["Dal Lake", "Mughal Gardens", "Gulmarg", "Pahalgam", "Sonamarg"]
  },
  {
    name: "Bali",
    country: "Indonesia",
    region: "Bali",
    bestFor: "honeymoon, villas, beaches, wellness, nightlife",
    bestSeason: "April to October",
    budgetHint: "INR 55k-1.8L per person for 5-7 days",
    hotels: ["Ayana Resort Bali", "Maya Ubud Resort", "The Anvaya Beach Resort Bali"],
    highlights: ["Ubud", "Kintamani", "Nusa Penida", "Uluwatu Temple", "Seminyak"]
  },
  {
    name: "Goa",
    country: "India",
    region: "Goa",
    bestFor: "beaches, nightlife, villas, short breaks",
    bestSeason: "November to February",
    budgetHint: "INR 18k-70k per person for 3-5 days",
    hotels: ["Taj Cidade de Goa", "Alila Diwa Goa", "W Goa"],
    highlights: ["Baga", "Anjuna", "Fontainhas", "Dudhsagar Falls", "Fort Aguada"]
  },
  {
    name: "Dubai",
    country: "United Arab Emirates",
    region: "Dubai",
    bestFor: "luxury, shopping, desert safari, family attractions",
    bestSeason: "November to March",
    budgetHint: "INR 60k-1.7L per person for 4-6 days",
    hotels: ["Atlantis The Palm", "Address Downtown", "Rove Downtown"],
    highlights: ["Burj Khalifa", "Dubai Mall", "Desert Safari", "Marina", "Palm Jumeirah"]
  },
  {
    name: "Singapore",
    country: "Singapore",
    region: "Singapore",
    bestFor: "families, MICE, city breaks, theme parks",
    bestSeason: "February to April, year-round city travel",
    budgetHint: "INR 75k-1.8L per person for 4-5 days",
    hotels: ["Marina Bay Sands", "Village Hotel Sentosa", "Parkroyal Collection Marina Bay"],
    highlights: ["Sentosa", "Gardens by the Bay", "Universal Studios", "Marina Bay", "Chinatown"]
  },
  {
    name: "Swiss Alps",
    country: "Switzerland",
    region: "Central Europe",
    bestFor: "luxury, rail journeys, snow, scenic towns",
    bestSeason: "June to September, December to March for snow",
    budgetHint: "INR 2L-5L per person for 6-8 days",
    hotels: ["Hotel Schweizerhof Luzern", "Zermatterhof", "Victoria Jungfrau Grand Hotel"],
    highlights: ["Lucerne", "Interlaken", "Jungfraujoch", "Zermatt", "Glacier Express"]
  },
  {
    name: "Kerala",
    country: "India",
    region: "Kerala",
    bestFor: "family, honeymoon, backwaters, nature",
    bestSeason: "October to March",
    budgetHint: "INR 25k-80k per person for 5-6 days",
    hotels: ["Kumarakom Lake Resort", "Fragrant Nature Munnar", "Brunton Boatyard"],
    highlights: ["Munnar", "Thekkady", "Alleppey Houseboat", "Kumarakom", "Fort Kochi"]
  },
  {
    name: "Thailand",
    country: "Thailand",
    region: "Southeast Asia",
    bestFor: "beaches, nightlife, budget international trips",
    bestSeason: "November to April",
    budgetHint: "INR 55k-1.5L per person for 5-7 days",
    hotels: ["SAii Phi Phi Island Village", "Amari Phuket", "Eastin Grand Hotel Sathorn Bangkok"],
    highlights: ["Bangkok", "Phuket", "Phi Phi Islands", "Krabi", "Chiang Mai"]
  },
  {
    name: "Kyoto",
    country: "Japan",
    region: "Kansai",
    bestFor: "culture, temples, food, premium city travel",
    bestSeason: "March to May, October to November",
    budgetHint: "INR 1.8L-4L per person for 5-7 days",
    hotels: ["Hotel The Mitsui Kyoto", "Cross Hotel Kyoto", "The Thousand Kyoto"],
    highlights: ["Fushimi Inari", "Arashiyama", "Kiyomizu-dera", "Gion", "Nishiki Market"]
  }
];

export function searchDestinations(query: string) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return destinationSuggestions.slice(0, 6);
  }
  return destinationSuggestions
    .filter((destination) =>
      [
        destination.name,
        destination.country,
        destination.region,
        destination.bestFor,
        destination.bestSeason,
        destination.hotels.join(" "),
        destination.highlights.join(" ")
      ]
        .join(" ")
        .toLowerCase()
        .includes(normalized),
    )
    .slice(0, 6);
}
