import { useEffect, useState } from 'react';
import api from '../api/client';

/** Loads the crop list (from the SOAP service via REST) and the district list. */
export default function useLookups() {
  const [crops, setCrops] = useState([]);
  const [districts, setDistricts] = useState([]);

  useEffect(() => {
    api.get('/market/crops').then(({ data }) => setCrops(data.data)).catch(() => setCrops([]));
    api.get('/weather/districts').then(({ data }) => setDistricts(data.data)).catch(() => setDistricts([]));
  }, []);

  return { crops, districts };
}
