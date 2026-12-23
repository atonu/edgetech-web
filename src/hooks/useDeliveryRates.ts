'use client';
import { useEffect, useState } from 'react';
import { DeliveryRates, deliveryApi } from '@/lib/api';

let cached: DeliveryRates | null = null;

/** Delivery charges, or null while loading or if they cannot be loaded. Then show "Confirmed by phone". */
export function useDeliveryRates(): DeliveryRates | null {
  const [rates, setRates] = useState(cached);
  useEffect(() => {
    if (cached) return;
    let active = true;
    deliveryApi.getRates()
      .then(res => {
        cached = res.data;
        if (active) setRates(res.data);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);
  return rates;
}
