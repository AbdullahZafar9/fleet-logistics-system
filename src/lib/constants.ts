export const APP_NAME = "FleetFlow";
export const APP_DESCRIPTION =
  "Fleet operations, trip tracking, fuel, and maintenance in one control room.";
export const PAGE_SIZE = 10;

export const PAKISTAN_CITIES = [
  { name: "Karachi", address: "Port Qasim Industrial Area, Karachi", lat: 24.8607, lng: 67.0011 },
  { name: "Lahore", address: "Ravi Road Logistics Hub, Lahore", lat: 31.5204, lng: 74.3587 },
  { name: "Islamabad", address: "I-9 Industrial Area, Islamabad", lat: 33.6844, lng: 73.0479 },
  { name: "Rawalpindi", address: "Committee Chowk, Rawalpindi", lat: 33.5651, lng: 73.0169 },
  { name: "Faisalabad", address: "Sargodha Road, Faisalabad", lat: 31.4187, lng: 73.0791 },
  { name: "Multan", address: "Vehari Road, Multan", lat: 30.1575, lng: 71.5249 },
  { name: "Hyderabad", address: "Auto Bhan Road, Hyderabad", lat: 25.396, lng: 68.3578 },
  { name: "Sukkur", address: "Bypass Road, Sukkur", lat: 27.7052, lng: 68.8574 },
  { name: "Peshawar", address: "Ring Road, Peshawar", lat: 34.0151, lng: 71.5249 },
  { name: "Quetta", address: "Sariab Road, Quetta", lat: 30.1798, lng: 66.975 },
  { name: "Sialkot", address: "Daska Road, Sialkot", lat: 32.4945, lng: 74.5229 },
] as const;

export const VEHICLE_TYPES = ["TRUCK", "VAN", "PICKUP", "TRAILER", "BUS", "MINI_TRUCK"] as const;
export const VEHICLE_STATUSES = [
  "AVAILABLE",
  "ON_TRIP",
  "MAINTENANCE",
  "OUT_OF_SERVICE",
] as const;
export const DRIVER_STATUSES = ["AVAILABLE", "ON_TRIP", "ON_LEAVE", "INACTIVE"] as const;
export const TRIP_STATUSES = ["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;
export const MAINTENANCE_TYPES = [
  "PREVENTIVE",
  "REPAIR",
  "INSPECTION",
  "OIL_CHANGE",
  "TYRES",
  "OTHER",
] as const;
export const MAINTENANCE_STATUSES = [
  "SCHEDULED",
  "IN_PROGRESS",
  "COMPLETED",
  "OVERDUE",
  "CANCELLED",
] as const;
