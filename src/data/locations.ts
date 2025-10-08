import { countries, Country } from "./countries";
import { cities, City } from "./cities";

export type Location = (Country | City) & {
  displayName: string;
};

export type GameMode = "countries" | "cities" | "population" | "rank" | "flags";

export const getLocations = (mode: GameMode): Location[] => {
  if (mode === "cities") {
    return cities.map(city => ({
      ...city,
      displayName: `${city.name}, ${city.country}`,
    }));
  }
  return countries.map(country => ({
    ...country,
    displayName: country.name,
  }));
};
