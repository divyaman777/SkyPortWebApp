/** Where NASA's big antennas point right now, by name such as "DSS-14". */

import { useEffect, useState } from 'react';
import { fetchDsnDishes, type DsnDish } from '@/lib/dsn';

const REFRESH_MS = 60_000;
const NONE: ReadonlyMap<string, DsnDish> = new Map();

export function useDsnDishes(isWanted: boolean): ReadonlyMap<string, DsnDish> {
  const [dishes, setDishes] = useState(NONE);
  useEffect(() => {
    if (!isWanted) return;
    let isGone = false;
    const refresh = async () => {
      const latest = await fetchDsnDishes();
      if (!isGone) setDishes(new Map(latest.map(dish => [dish.dish.replace('DSS', 'DSS-'), dish])));
    };
    refresh();
    const interval = setInterval(refresh, REFRESH_MS);
    return () => {
      isGone = true;
      clearInterval(interval);
    };
  }, [isWanted]);
  return isWanted ? dishes : NONE;
}
