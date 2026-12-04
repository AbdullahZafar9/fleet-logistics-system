export type MapTrip = {
  id: string;
  tripNumber: string;
  status: string;
  driverName: string;
  vehiclePlate: string;
  origin: { name: string; lat: number; lng: number };
  destination: { name: string; lat: number; lng: number };
  current: { lat: number; lng: number };
  speedKph?: number;
};

export type LatLngTuple = [number, number];
