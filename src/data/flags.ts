import { countries as ALL_COUNTRIES } from "./countries";

const FLAG_MAP: Record<string, string> = {
  "United States": "🇺🇸", "Canada": "🇨🇦", "Mexico": "🇲🇽", "Guatemala": "🇬🇹",
  "Honduras": "🇭🇳", "Nicaragua": "🇳🇮", "El Salvador": "🇸🇻", "Costa Rica": "🇨🇷",
  "Panama": "🇵🇦", "Belize": "🇧🇿", "Cuba": "🇨🇺", "Jamaica": "🇯🇲",
  "Dominican Republic": "🇩🇴", "Haiti": "🇭🇹", "Puerto Rico": "🇵🇷",
  "Trinidad and Tobago": "🇹🇹", "Bahamas": "🇧🇸", "Barbados": "🇧🇧",
  "Brazil": "🇧🇷", "Argentina": "🇦🇷", "Chile": "🇨🇱", "Colombia": "🇨🇴",
  "Peru": "🇵🇪", "Venezuela": "🇻🇪", "Ecuador": "🇪🇨", "Bolivia": "🇧🇴",
  "Paraguay": "🇵🇾", "Uruguay": "🇺🇾", "Guyana": "🇬🇾", "Suriname": "🇸🇷",
  "French Guiana": "🇬🇫", "United Kingdom": "🇬🇧", "France": "🇫🇷",
  "Germany": "🇩🇪", "Italy": "🇮🇹", "Spain": "🇪🇸", "Portugal": "🇵🇹",
  "Netherlands": "🇳🇱", "Belgium": "🇧🇪", "Switzerland": "🇨🇭", "Austria": "🇦🇹",
  "Ireland": "🇮🇪", "Luxembourg": "🇱🇺", "Monaco": "🇲🇨", "Sweden": "🇸🇪",
  "Norway": "🇳🇴", "Finland": "🇫🇮", "Denmark": "🇩🇰", "Iceland": "🇮🇸",
  "Estonia": "🇪🇪", "Latvia": "🇱🇻", "Lithuania": "🇱🇹", "Poland": "🇵🇱",
  "Czech Republic": "🇨🇿", "Slovakia": "🇸🇰", "Hungary": "🇭🇺", "Romania": "🇷🇴",
  "Bulgaria": "🇧🇬", "Ukraine": "🇺🇦", "Belarus": "🇧🇾", "Moldova": "🇲🇩",
  "Russia": "🇷🇺", "Greece": "🇬🇷", "Albania": "🇦🇱", "North Macedonia": "🇲🇰",
  "Serbia": "🇷🇸", "Croatia": "🇭🇷", "Bosnia and Herzegovina": "🇧🇦",
  "Slovenia": "🇸🇮", "Montenegro": "🇲🇪", "Kosovo": "🇽🇰", "Cyprus": "🇨🇾",
  "Malta": "🇲🇹", "Turkey": "🇹🇷", "Iran": "🇮🇷", "Iraq": "🇮🇶",
  "Saudi Arabia": "🇸🇦", "Israel": "🇮🇱", "Jordan": "🇯🇴", "Lebanon": "🇱🇧",
  "Syria": "🇸🇾", "Yemen": "🇾🇪", "Oman": "🇴🇲", "United Arab Emirates": "🇦🇪",
  "Qatar": "🇶🇦", "Kuwait": "🇰🇼", "Bahrain": "🇧🇭", "Palestine": "🇵🇸",
  "Armenia": "🇦🇲", "Azerbaijan": "🇦🇿", "Georgia": "🇬🇪", "Afghanistan": "🇦🇫",
  "Kazakhstan": "🇰🇿", "Uzbekistan": "🇺🇿", "Turkmenistan": "🇹🇲",
  "Tajikistan": "🇹🇯", "Kyrgyzstan": "🇰🇬", "China": "🇨🇳", "Japan": "🇯🇵",
  "South Korea": "🇰🇷", "North Korea": "🇰🇵", "Mongolia": "🇲🇳", "Taiwan": "🇹🇼",
  "Hong Kong": "🇭🇰", "Macau": "🇲🇴", "India": "🇮🇳", "Pakistan": "🇵🇰",
  "Bangladesh": "🇧🇩", "Nepal": "🇳🇵", "Sri Lanka": "🇱🇰", "Bhutan": "🇧🇹",
  "Maldives": "🇲🇻", "Indonesia": "🇮🇩", "Thailand": "🇹🇭", "Vietnam": "🇻🇳",
  "Philippines": "🇵🇭", "Malaysia": "🇲🇾", "Singapore": "🇸🇬", "Myanmar": "🇲🇲",
  "Cambodia": "🇰🇭", "Laos": "🇱🇦", "Brunei": "🇧🇳", "East Timor": "🇹🇱",
  "Australia": "🇦🇺", "New Zealand": "🇳🇿", "Papua New Guinea": "🇵🇬",
  "Fiji": "🇫🇯", "Solomon Islands": "🇸🇧", "Vanuatu": "🇻🇺", "Samoa": "🇼🇸",
  "Tonga": "🇹🇴", "Palau": "🇵🇼", "Micronesia": "🇫🇲", "Egypt": "🇪🇬",
  "Morocco": "🇲🇦", "Algeria": "🇩🇿", "Tunisia": "🇹🇳", "Libya": "🇱🇾",
  "Sudan": "🇸🇩", "South Sudan": "🇸🇸", "Mauritania": "🇲🇷",
  "Western Sahara": "🇪🇭", "Nigeria": "🇳🇬", "Ghana": "🇬🇭", "Senegal": "🇸🇳",
  "Cameroon": "🇨🇲", "Ivory Coast": "🇨🇮", "Mali": "🇲🇱", "Burkina Faso": "🇧🇫",
  "Niger": "🇳🇪", "Guinea": "🇬🇳", "Benin": "🇧🇯", "Togo": "🇹🇬",
  "Sierra Leone": "🇸🇱", "Liberia": "🇱🇷", "The Gambia": "🇬🇲",
  "Guinea-Bissau": "🇬🇼", "Cape Verde": "🇨🇻", "Kenya": "🇰🇪", "Ethiopia": "🇪🇹",
  "Tanzania": "🇹🇿", "Uganda": "🇺🇬", "Somalia": "🇸🇴", "Eritrea": "🇪🇷",
  "Djibouti": "🇩🇯", "Rwanda": "🇷🇼", "Burundi": "🇧🇮", "Seychelles": "🇸🇨",
  "Mauritius": "🇲🇺", "Comoros": "🇰🇲",
  "Democratic Republic of the Congo": "🇨🇩", "Republic of the Congo": "🇨🇬",
  "Central African Republic": "🇨🇫", "Chad": "🇹🇩", "Gabon": "🇬🇦",
  "Equatorial Guinea": "🇬🇶", "São Tomé and Príncipe": "🇸🇹",
  "South Africa": "🇿🇦", "Zimbabwe": "🇿🇼", "Mozambique": "🇲🇿", "Angola": "🇦🇴",
  "Madagascar": "🇲🇬", "Zambia": "🇿🇲", "Namibia": "🇳🇦", "Botswana": "🇧🇼",
  "Malawi": "🇲🇼", "Lesotho": "🇱🇸", "Eswatini": "🇸🇿", "Greenland": "🇬🇱",
  "Liechtenstein": "🇱🇮", "San Marino": "🇸🇲", "Vatican City": "🇻🇦",
  "Andorra": "🇦🇩", "Saint Lucia": "🇱🇨", "Saint Vincent and the Grenadines": "🇻🇨",
  "Grenada": "🇬🇩", "Antigua and Barbuda": "🇦🇬", "Dominica": "🇩🇲",
  "Saint Kitts and Nevis": "🇰🇳", "Marshall Islands": "🇲🇭", "Kiribati": "🇰🇮",
  "Tuvalu": "🇹🇻", "Nauru": "🇳🇷", "Timor-Leste": "🇹🇱",
};

export function getCountryFlag(countryName: string): string {
  return FLAG_MAP[countryName] || "🏴";
}

export function buildFlagChoices(targetName: string): string[] {
  let seed = 0;
  for (let i = 0; i < targetName.length; i++) {
    seed = (seed * 31 + targetName.charCodeAt(i)) >>> 0;
  }
  const others = ALL_COUNTRIES.map((c) => c.name).filter((n) => n !== targetName);
  const picks: string[] = [targetName];
  let cursor = seed;
  while (picks.length < 4 && others.length > 0) {
    cursor = (cursor * 1664525 + 1013904223) >>> 0;
    const idx = cursor % others.length;
    picks.push(others.splice(idx, 1)[0]);
  }
  for (let i = picks.length - 1; i > 0; i--) {
    cursor = (cursor * 1664525 + 1013904223) >>> 0;
    const j = cursor % (i + 1);
    [picks[i], picks[j]] = [picks[j], picks[i]];
  }
  return picks;
}

export function buildFlagHint(countryName: string): string {
  const words = countryName.split(" ");
  if (words.length > 1) {
    return `${words[0][0]}${".".repeat(words[0].length - 1)} (${words.length} words)`;
  }
  return `${countryName[0]}${".".repeat(countryName.length - 1)} (${countryName.length} letters)`;
}
