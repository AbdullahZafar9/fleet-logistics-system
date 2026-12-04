import { z } from "zod";

import {
  DRIVER_STATUSES,
  MAINTENANCE_STATUSES,
  MAINTENANCE_TYPES,
  TRIP_STATUSES,
  VEHICLE_STATUSES,
  VEHICLE_TYPES,
} from "@/lib/constants";

const phoneRegex = /^[+0-9()\-\s]{7,20}$/;
const dateInput = z.union([z.string(), z.date()]);

const optionalDate = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? null : value),
  z.coerce.date().nullable(),
);

const optionalUrl = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? null : value),
  z.string().url().nullable(),
);

const optionalText = (max: number) =>
  z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? null : value),
    z.string().trim().max(max).nullable(),
  );

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const vehicleSchema = z.object({
  plateNumber: z.string().trim().min(2, "Plate number is required").max(20),
  type: z.enum(VEHICLE_TYPES),
  make: z.string().trim().min(1, "Make is required").max(50),
  model: z.string().trim().min(1, "Model is required").max(50),
  year: z.coerce
    .number()
    .int()
    .min(1990)
    .max(new Date().getFullYear() + 1),
  capacityKg: z.coerce.number().int().positive().max(50000),
  odometerKm: z.coerce.number().int().min(0).max(2_000_000),
  status: z.enum(VEHICLE_STATUSES).default("AVAILABLE"),
  insuranceExpiry: optionalDate,
  imageUrl: optionalUrl,
});

export const vehicleUpdateSchema = vehicleSchema.partial();

export const driverCreateSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  phone: z.string().trim().regex(phoneRegex, "Enter a valid phone number"),
  password: z.string().min(8, "Password must be at least 8 characters").optional(),
  licenseNumber: z.string().trim().min(3, "License number is required").max(30),
  licenseExpiry: z.coerce.date(),
  address: optionalText(200),
  emergencyContact: optionalText(40),
  status: z.enum(DRIVER_STATUSES).default("AVAILABLE"),
});

export const driverUpdateSchema = driverCreateSchema
  .omit({ password: true })
  .partial();

export const tripSchema = z.object({
  vehicleId: z.string().min(1, "Select a vehicle"),
  driverId: z.string().min(1, "Select a driver"),
  originName: z.string().trim().min(1, "Origin is required").max(80),
  originAddress: optionalText(200),
  originLat: z.coerce.number().min(-90).max(90),
  originLng: z.coerce.number().min(-180).max(180),
  destinationName: z.string().trim().min(1, "Destination is required").max(80),
  destinationAddress: optionalText(200),
  destinationLat: z.coerce.number().min(-90).max(90),
  destinationLng: z.coerce.number().min(-180).max(180),
  scheduledStart: z.coerce.date(),
  distanceKm: z.coerce.number().nonnegative().max(10000).optional().nullable(),
  cargoDescription: optionalText(200),
  cargoWeightKg: z.coerce.number().nonnegative().max(50000).optional().nullable(),
  notes: optionalText(500),
});

export const tripUpdateSchema = tripSchema.partial().omit({
  vehicleId: true,
  driverId: true,
});

export const tripStatusSchema = z.object({
  status: z.enum(TRIP_STATUSES),
  note: optionalText(300),
  recipientName: optionalText(120),
  recipientPhone: optionalText(40),
  proofNotes: optionalText(300),
});

export const tripLocationSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  speedKph: z.coerce.number().nonnegative().max(200).optional().nullable(),
});

export const fuelLogSchema = z.object({
  vehicleId: z.string().min(1, "Select a vehicle"),
  tripId: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? null : value),
    z.string().min(1).nullable(),
  ),
  logDate: z.coerce.date(),
  liters: z.coerce.number().positive().max(2000),
  pricePerLiter: z.coerce.number().positive().max(10000),
  odometerKm: z.coerce.number().int().nonnegative(),
  stationName: optionalText(100),
  notes: optionalText(300),
});

export const maintenanceSchema = z.object({
  vehicleId: z.string().min(1, "Select a vehicle"),
  type: z.enum(MAINTENANCE_TYPES),
  description: z.string().trim().min(3, "Describe the work").max(300),
  scheduledDate: z.coerce.date(),
  cost: z.coerce.number().nonnegative().max(10_000_000).optional().nullable(),
  vendor: optionalText(100),
  odometerKm: z.coerce.number().int().nonnegative().optional().nullable(),
  status: z.enum(MAINTENANCE_STATUSES).default("SCHEDULED"),
  notes: optionalText(500),
});

export const maintenanceUpdateSchema = z.object({
  type: z.enum(MAINTENANCE_TYPES).optional(),
  description: z.string().trim().min(3).max(300).optional(),
  scheduledDate: dateInput.optional(),
  completedDate: optionalDate.optional(),
  cost: z.coerce.number().nonnegative().max(10_000_000).optional().nullable(),
  vendor: optionalText(100).optional(),
  odometerKm: z.coerce.number().int().nonnegative().optional().nullable(),
  status: z.enum(MAINTENANCE_STATUSES).optional(),
  notes: optionalText(500).optional(),
});

export const notificationReadSchema = z.object({
  id: z.string().min(1),
});

export const userUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: optionalText(20).optional(),
  role: z.enum(["ADMIN", "DISPATCHER", "DRIVER"]).optional(),
  isActive: z.boolean().optional(),
});

export const userCreateSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  phone: optionalText(20),
  role: z.enum(["ADMIN", "DISPATCHER"]),
  password: z.string().min(8, "Password must be at least 8 characters"),
});
