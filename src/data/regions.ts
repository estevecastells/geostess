import type { Country } from "./countries";
import type { City } from "./cities";
import type { Location } from "./locations";

export type RegionId = "all" | "europe" | "americas" | "asia" | "africa" | "oceania";

export const REGION_OPTIONS: { id: RegionId; label: string }[] = [
  { id: "all", label: "World" },
  { id: "europe", label: "Europe" },
  { id: "americas", label: "Americas" },
  { id: "asia", label: "Asia" },
  { id: "africa", label: "Africa" },
  { id: "oceania", label: "Oceania" },
];

const COUNTRY_REGION_MAP: Record<string, Exclude<RegionId, "all">> = {
  // Americas
  "United States": "americas", "Canada": "americas", "Mexico": "americas", "Guatemala": "americas",
  "Honduras": "americas", "Nicaragua": "americas", "El Salvador": "americas", "Costa Rica": "americas",
  "Panama": "americas", "Belize": "americas", "Cuba": "americas", "Jamaica": "americas",
  "Dominican Republic": "americas", "Haiti": "americas", "Puerto Rico": "americas",
  "Trinidad and Tobago": "americas", "Bahamas": "americas", "Barbados": "americas",
  "Brazil": "americas", "Argentina": "americas", "Chile": "americas", "Colombia": "americas",
  "Peru": "americas", "Venezuela": "americas", "Ecuador": "americas", "Bolivia": "americas",
  "Paraguay": "americas", "Uruguay": "americas", "Guyana": "americas", "Suriname": "americas",
  "French Guiana": "americas", "Greenland": "americas", "Saint Lucia": "americas",
  "Saint Vincent and the Grenadines": "americas", "Grenada": "americas",
  "Antigua and Barbuda": "americas", "Dominica": "americas", "Saint Kitts and Nevis": "americas",

  // Europe
  "United Kingdom": "europe", "France": "europe", "Germany": "europe", "Italy": "europe",
  "Spain": "europe", "Portugal": "europe", "Netherlands": "europe", "Belgium": "europe",
  "Switzerland": "europe", "Austria": "europe", "Ireland": "europe", "Luxembourg": "europe",
  "Monaco": "europe", "Sweden": "europe", "Norway": "europe", "Finland": "europe",
  "Denmark": "europe", "Iceland": "europe", "Estonia": "europe", "Latvia": "europe",
  "Lithuania": "europe", "Poland": "europe", "Czech Republic": "europe", "Slovakia": "europe",
  "Hungary": "europe", "Romania": "europe", "Bulgaria": "europe", "Ukraine": "europe",
  "Belarus": "europe", "Moldova": "europe", "Russia": "europe", "Greece": "europe",
  "Albania": "europe", "North Macedonia": "europe", "Serbia": "europe", "Croatia": "europe",
  "Bosnia and Herzegovina": "europe", "Slovenia": "europe", "Montenegro": "europe",
  "Kosovo": "europe", "Cyprus": "europe", "Malta": "europe", "Liechtenstein": "europe",
  "San Marino": "europe", "Vatican City": "europe", "Andorra": "europe",

  // Asia & Middle East
  "Turkey": "asia", "Iran": "asia", "Iraq": "asia", "Saudi Arabia": "asia", "Israel": "asia",
  "Jordan": "asia", "Lebanon": "asia", "Syria": "asia", "Yemen": "asia", "Oman": "asia",
  "United Arab Emirates": "asia", "Qatar": "asia", "Kuwait": "asia", "Bahrain": "asia",
  "Palestine": "asia", "Armenia": "asia", "Azerbaijan": "asia", "Georgia": "asia",
  "Afghanistan": "asia", "Kazakhstan": "asia", "Uzbekistan": "asia", "Turkmenistan": "asia",
  "Tajikistan": "asia", "Kyrgyzstan": "asia", "China": "asia", "Japan": "asia",
  "South Korea": "asia", "North Korea": "asia", "Mongolia": "asia", "Taiwan": "asia",
  "Hong Kong": "asia", "Macau": "asia", "India": "asia", "Pakistan": "asia",
  "Bangladesh": "asia", "Nepal": "asia", "Sri Lanka": "asia", "Bhutan": "asia",
  "Maldives": "asia", "Indonesia": "asia", "Thailand": "asia", "Vietnam": "asia",
  "Philippines": "asia", "Malaysia": "asia", "Singapore": "asia", "Myanmar": "asia",
  "Cambodia": "asia", "Laos": "asia", "Brunei": "asia", "Timor-Leste": "asia", "East Timor": "asia",

  // Oceania
  "Australia": "oceania", "New Zealand": "oceania", "Papua New Guinea": "oceania",
  "Fiji": "oceania", "Solomon Islands": "oceania", "Vanuatu": "oceania", "Samoa": "oceania",
  "Tonga": "oceania", "Palau": "oceania", "Micronesia": "oceania",
  "Marshall Islands": "oceania", "Kiribati": "oceania", "Tuvalu": "oceania", "Nauru": "oceania",

  // Africa
  "Egypt": "africa", "Morocco": "africa", "Algeria": "africa", "Tunisia": "africa",
  "Libya": "africa", "Sudan": "africa", "South Sudan": "africa", "Mauritania": "africa",
  "Western Sahara": "africa", "Nigeria": "africa", "Ghana": "africa", "Senegal": "africa",
  "Cameroon": "africa", "Ivory Coast": "africa", "Mali": "africa", "Burkina Faso": "africa",
  "Niger": "africa", "Guinea": "africa", "Benin": "africa", "Togo": "africa",
  "Sierra Leone": "africa", "Liberia": "africa", "The Gambia": "africa", "Guinea-Bissau": "africa",
  "Cape Verde": "africa", "Kenya": "africa", "Ethiopia": "africa", "Tanzania": "africa",
  "Uganda": "africa", "Somalia": "africa", "Eritrea": "africa", "Djibouti": "africa",
  "Rwanda": "africa", "Burundi": "africa", "Seychelles": "africa", "Mauritius": "africa",
  "Comoros": "africa", "Democratic Republic of the Congo": "africa", "DR Congo": "africa",
  "Republic of the Congo": "africa", "Central African Republic": "africa", "Chad": "africa",
  "Gabon": "africa", "Equatorial Guinea": "africa", "São Tomé and Príncipe": "africa",
  "South Africa": "africa", "Zimbabwe": "africa", "Mozambique": "africa", "Angola": "africa",
  "Madagascar": "africa", "Zambia": "africa", "Namibia": "africa", "Botswana": "africa",
  "Malawi": "africa", "Lesotho": "africa", "Eswatini": "africa",

  // Common city-country aliases used in cities.ts
  "USA": "americas", "UK": "europe", "UAE": "asia", "Czechia": "europe",
  "Gambia": "africa", "South Korea ": "asia",
};

export function getCountryRegion(countryName: string): Exclude<RegionId, "all"> {
  const direct = COUNTRY_REGION_MAP[countryName.trim()];
  if (direct) return direct;
  return "europe";
}

export function filterCountriesByRegion(list: Country[], region: RegionId): Country[] {
  if (region === "all") return list;
  const filtered = list.filter((c) => getCountryRegion(c.name) === region);
  return filtered.length > 0 ? filtered : list;
}

export function filterCitiesByRegion(list: City[], region: RegionId): City[] {
  if (region === "all") return list;
  const filtered = list.filter((c) => getCountryRegion(c.country) === region);
  return filtered.length > 0 ? filtered : list;
}

export function filterLocationsByRegion(list: Location[], region: RegionId): Location[] {
  if (region === "all") return list;
  const filtered = list.filter((loc) => {
    const countryName = "country" in loc && typeof loc.country === "string"
      ? loc.country
      : loc.name;
    return getCountryRegion(countryName) === region;
  });
  return filtered.length > 0 ? filtered : list;
}
