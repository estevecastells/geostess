export interface PopulationData {
  country: string;
  population2024: number;
  population2023: number;
  area: string;
  density: number;
  growthRate: number;
  worldPercentage: number;
  worldRank: number;
}

// Parse CSV data into typed objects
export const populationData: PopulationData[] = [
  { country: "India", population2024: 1441719852, population2023: 1428627663, area: "3M", density: 485.0, growthRate: 0.0092, worldPercentage: 0.1801, worldRank: 1 },
  { country: "China", population2024: 1425178782, population2023: 1425671352, area: "9.4M", density: 151.0, growthRate: -0.0003, worldPercentage: 0.178, worldRank: 2 },
  { country: "United States", population2024: 341814420, population2023: 339996563, area: "9.1M", density: 37.0, growthRate: 0.0053, worldPercentage: 0.0427, worldRank: 3 },
  { country: "Indonesia", population2024: 279798049, population2023: 277534122, area: "1.9M", density: 149.0, growthRate: 0.0082, worldPercentage: 0.035, worldRank: 4 },
  { country: "Pakistan", population2024: 245209815, population2023: 240485658, area: "770.9K", density: 318.0, growthRate: 0.0196, worldPercentage: 0.0306, worldRank: 5 },
  { country: "Nigeria", population2024: 229152217, population2023: 223804632, area: "910.8K", density: 252.0, growthRate: 0.0239, worldPercentage: 0.0286, worldRank: 6 },
  { country: "Brazil", population2024: 217637297, population2023: 216422446, area: "8.4M", density: 26.0, growthRate: 0.0056, worldPercentage: 0.0272, worldRank: 7 },
  { country: "Bangladesh", population2024: 174701211, population2023: 172954319, area: "130.2K", density: 1342.0, growthRate: 0.0101, worldPercentage: 0.0218, worldRank: 8 },
  { country: "Russia", population2024: 143957079, population2023: 144444359, area: "16.4M", density: 9.0, growthRate: -0.0034, worldPercentage: 0.018, worldRank: 9 },
  { country: "Ethiopia", population2024: 129719719, population2023: 126527060, area: "1.1M", density: 115.0, growthRate: 0.0252, worldPercentage: 0.0162, worldRank: 10 },
  { country: "Mexico", population2024: 129388467, population2023: 128455567, area: "1.9M", density: 67.0, growthRate: 0.0073, worldPercentage: 0.0162, worldRank: 11 },
  { country: "Japan", population2024: 122631432, population2023: 123294513, area: "364.5K", density: 336.0, growthRate: -0.0054, worldPercentage: 0.0153, worldRank: 12 },
  { country: "Philippines", population2024: 119106224, population2023: 117337368, area: "298.2K", density: 399.0, growthRate: 0.0151, worldPercentage: 0.0149, worldRank: 13 },
  { country: "Egypt", population2024: 114484252, population2023: 112716598, area: "1M", density: 115.0, growthRate: 0.0157, worldPercentage: 0.0143, worldRank: 14 },
  { country: "DR Congo", population2024: 105625114, population2023: 102262808, area: "2.3M", density: 47.0, growthRate: 0.0329, worldPercentage: 0.0132, worldRank: 15 },
  { country: "Vietnam", population2024: 99497680, population2023: 98858950, area: "313.4K", density: 317.0, growthRate: 0.0065, worldPercentage: 0.0124, worldRank: 16 },
  { country: "Iran", population2024: 89809781, population2023: 89172767, area: "1.6M", density: 55.0, growthRate: 0.0071, worldPercentage: 0.0112, worldRank: 17 },
  { country: "Turkey", population2024: 86260417, population2023: 85816199, area: "783.6K", density: 110.0, growthRate: 0.0052, worldPercentage: 0.0108, worldRank: 18 },
  { country: "Germany", population2024: 83252474, population2023: 83294633, area: "349.4K", density: 238.0, growthRate: -0.0005, worldPercentage: 0.0104, worldRank: 19 },
  { country: "Thailand", population2024: 71885799, population2023: 71801279, area: "510.9K", density: 141.0, growthRate: 0.0012, worldPercentage: 0.009, worldRank: 20 },
  { country: "United Kingdom", population2024: 67961439, population2023: 67736802, area: "241.9K", density: 281.0, growthRate: 0.0033, worldPercentage: 0.0085, worldRank: 22 },
  { country: "France", population2024: 64881830, population2023: 64756584, area: "547.6K", density: 118.0, growthRate: 0.0019, worldPercentage: 0.0081, worldRank: 23 },
  { country: "South Africa", population2024: 61020221, population2023: 60414495, area: "1.2M", density: 50.0, growthRate: 0.01, worldPercentage: 0.0076, worldRank: 24 },
  { country: "Italy", population2024: 58697744, population2023: 58870762, area: "295.7K", density: 198.0, growthRate: -0.0029, worldPercentage: 0.0073, worldRank: 25 },
  { country: "Tanzania", population2024: 69419073, population2023: 67438106, area: "885.8K", density: 78.0, growthRate: 0.0294, worldPercentage: 0.0087, worldRank: 21 },
  { country: "Kenya", population2024: 56203030, population2023: 55100586, area: "569.1K", density: 99.0, growthRate: 0.02, worldPercentage: 0.007, worldRank: 26 },
  { country: "South Korea", population2024: 51741963, population2023: 51784059, area: "97.6K", density: 530.0, growthRate: -0.0008, worldPercentage: 0.0065, worldRank: 29 },
  { country: "Colombia", population2024: 52340774, population2023: 52085168, area: "1.1M", density: 47.0, growthRate: 0.0049, worldPercentage: 0.0065, worldRank: 28 },
  { country: "Spain", population2024: 47473373, population2023: 47519628, area: "499.6K", density: 95.0, growthRate: -0.001, worldPercentage: 0.0059, worldRank: 32 },
  { country: "Argentina", population2024: 46057866, population2023: 45773884, area: "2.7M", density: 17.0, growthRate: 0.0062, worldPercentage: 0.0058, worldRank: 35 },
  { country: "Algeria", population2024: 46278751, population2023: 45606480, area: "2.4M", density: 19.0, growthRate: 0.0147, worldPercentage: 0.0058, worldRank: 34 },
  { country: "Poland", population2024: 40221726, population2023: 41026067, area: "306.1K", density: 131.0, growthRate: -0.0196, worldPercentage: 0.005, worldRank: 37 },
  { country: "Canada", population2024: 39107046, population2023: 38781291, area: "9M", density: 4.0, growthRate: 0.0084, worldPercentage: 0.0049, worldRank: 38 },
  { country: "Morocco", population2024: 38211459, population2023: 37840044, area: "446.3K", density: 86.0, growthRate: 0.0098, worldPercentage: 0.0048, worldRank: 39 },
  { country: "Ukraine", population2024: 37937821, population2023: 36744634, area: "579.4K", density: 65.0, growthRate: 0.0325, worldPercentage: 0.0047, worldRank: 40 },
  { country: "Saudi Arabia", population2024: 37473929, population2023: 36947025, area: "2.1M", density: 17.0, growthRate: 0.0143, worldPercentage: 0.0047, worldRank: 42 },
  { country: "Peru", population2024: 34683444, population2023: 34352719, area: "1.3M", density: 27.0, growthRate: 0.0096, worldPercentage: 0.0043, worldRank: 47 },
  { country: "Malaysia", population2024: 34671895, population2023: 34308525, area: "328.6K", density: 106.0, growthRate: 0.0106, worldPercentage: 0.0043, worldRank: 48 },
  { country: "Venezuela", population2024: 29395334, population2023: 28838499, area: "882K", density: 33.0, growthRate: 0.0193, worldPercentage: 0.0037, worldRank: 52 },
  { country: "Nepal", population2024: 31240315, population2023: 30896590, area: "143.3K", density: 218.0, growthRate: 0.0111, worldPercentage: 0.0039, worldRank: 49 },
  { country: "Australia", population2024: 26699482, population2023: 26439111, area: "7.7M", density: 3.0, growthRate: 0.0098, worldPercentage: 0.0033, worldRank: 55 },
  { country: "North Korea", population2024: 26244582, population2023: 26160821, area: "120.4K", density: 218.0, growthRate: 0.0032, worldPercentage: 0.0033, worldRank: 56 },
  { country: "Taiwan", population2024: 23950214, population2023: 23923276, area: "36.2K", density: 662.0, growthRate: 0.0011, worldPercentage: 0.003, worldRank: 59 },
  { country: "Sri Lanka", population2024: 21949268, population2023: 21893579, area: "61.9K", density: 355.0, growthRate: 0.0025, worldPercentage: 0.0027, worldRank: 61 },
  { country: "Chile", population2024: 19658839, population2023: 19629590, area: "743.5K", density: 26.0, growthRate: 0.0015, worldPercentage: 0.0025, worldRank: 65 },
  { country: "Romania", population2024: 19618996, population2023: 19892812, area: "230.1K", density: 85.0, growthRate: -0.0138, worldPercentage: 0.0025, worldRank: 66 },
  { country: "Netherlands", population2024: 17671125, population2023: 17618299, area: "33.7K", density: 525.0, growthRate: 0.003, worldPercentage: 0.0022, worldRank: 72 },
  { country: "Ecuador", population2024: 18377367, population2023: 18190484, area: "248.4K", density: 74.0, growthRate: 0.0103, worldPercentage: 0.0023, worldRank: 69 },
  { country: "Guatemala", population2024: 18358430, population2023: 18092026, area: "107.2K", density: 171.0, growthRate: 0.0147, worldPercentage: 0.0023, worldRank: 70 },
  { country: "Cambodia", population2024: 17121847, population2023: 16944826, area: "176.5K", density: 97.0, growthRate: 0.0104, worldPercentage: 0.0021, worldRank: 73 },
  { country: "Belgium", population2024: 11715774, population2023: 11686140, area: "30.3K", density: 387.0, growthRate: 0.0025, worldPercentage: 0.0015, worldRank: 82 },
  { country: "Greece", population2024: 10302720, population2023: 10341277, area: "128.9K", density: 80.0, growthRate: -0.0037, worldPercentage: 0.0013, worldRank: 93 },
  { country: "Portugal", population2024: 10223349, population2023: 10247605, area: "91.6K", density: 112.0, growthRate: -0.0024, worldPercentage: 0.0013, worldRank: 94 },
  { country: "Czech Republic", population2024: 10503734, population2023: 10495295, area: "77.2K", density: 136.0, growthRate: 0.0008, worldPercentage: 0.0013, worldRank: 90 },
  { country: "Sweden", population2024: 10673669, population2023: 10612086, area: "407.3K", density: 26.0, growthRate: 0.0058, worldPercentage: 0.0013, worldRank: 88 },
  { country: "Hungary", population2024: 9994993, population2023: 10156239, area: "91.3K", density: 110.0, growthRate: -0.0159, worldPercentage: 0.0012, worldRank: 95 },
  { country: "Austria", population2024: 8977139, population2023: 8958960, area: "82.5K", density: 109.0, growthRate: 0.002, worldPercentage: 0.0011, worldRank: 101 },
  { country: "Switzerland", population2024: 8851431, population2023: 8796669, area: "39.5K", density: 224.0, growthRate: 0.0062, worldPercentage: 0.0011, worldRank: 102 },
  { country: "Israel", population2024: 9311652, population2023: 9174520, area: "21.6K", density: 430.0, growthRate: 0.0149, worldPercentage: 0.0012, worldRank: 98 },
  { country: "Serbia", population2024: 7097028, population2023: 7149077, area: "87.5K", density: 81.0, growthRate: -0.0073, worldPercentage: 0.0009, worldRank: 106 },
  { country: "Bulgaria", population2024: 6618615, population2023: 6687717, area: "108.6K", density: 61.0, growthRate: -0.0103, worldPercentage: 0.0008, worldRank: 110 },
  { country: "Denmark", population2024: 5939695, population2023: 5910913, area: "40K", density: 148.0, growthRate: 0.0049, worldPercentage: 0.0007, worldRank: 115 },
  { country: "Finland", population2024: 5549886, population2023: 5545475, area: "303.9K", density: 18.0, growthRate: 0.0008, worldPercentage: 0.0007, worldRank: 118 },
  { country: "Norway", population2024: 5514477, population2023: 5474360, area: "364.3K", density: 15.0, growthRate: 0.0073, worldPercentage: 0.0007, worldRank: 120 },
  { country: "New Zealand", population2024: 5269939, population2023: 5228100, area: "263.3K", density: 20.0, growthRate: 0.008, worldPercentage: 0.0007, worldRank: 122 },
  { country: "Ireland", population2024: 5089478, population2023: 5056935, area: "68.9K", density: 74.0, growthRate: 0.0064, worldPercentage: 0.0006, worldRank: 125 },
  { country: "Singapore", population2024: 6052709, population2023: 6014723, area: "718", density: 8430.0, growthRate: 0.0063, worldPercentage: 0.0008, worldRank: 114 },
];

export const getPopulationByCountry = (countryName: string): PopulationData | undefined => {
  return populationData.find(
    data => data.country.toLowerCase() === countryName.toLowerCase()
  );
};

export const formatPopulation = (pop: number): string => {
  if (pop >= 1000000000) {
    return `${(pop / 1000000000).toFixed(2)}B`;
  }
  if (pop >= 1000000) {
    return `${(pop / 1000000).toFixed(2)}M`;
  }
  if (pop >= 1000) {
    return `${(pop / 1000).toFixed(2)}K`;
  }
  return pop.toString();
};
