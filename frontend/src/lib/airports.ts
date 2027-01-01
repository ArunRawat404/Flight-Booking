import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Airport } from '@/types';

let cache: Airport[] | null = null;

/** All airports with their city. The airport api sends only the id of the city, so join them here. */
async function loadAirports(): Promise<Airport[]> {
  const [airports, cities] = await Promise.all([api.getAirports(), api.getCities()]);
  if (!airports.success) return [];
  const byId = new Map((cities.success ? cities.data : []).map((city) => [city.id, city]));
  return airports.data.map((airport) => ({ ...airport, city: airport.city ?? byId.get(airport.cityId) }));
}

/** Empty while loading. Loaded once, airports do not change while someone is looking for a flight. */
export function useAirports(): Airport[] {
  const [airports, setAirports] = useState<Airport[]>(cache ?? []);
  useEffect(() => {
    if (cache?.length) return;
    let current = true;
    loadAirports().then((list) => {
      cache = list;
      if (current) setAirports(list);
    });
    return () => { current = false; };
  }, []);
  return airports;
}

export const cityName = (airports: Airport[], code: string) => airports.find((a) => a.code === code)?.city?.name ?? code;
