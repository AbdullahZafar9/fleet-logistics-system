import {
  PrismaClient,
  Role,
  DriverStatus,
  VehicleType,
  VehicleStatus,
  TripStatus,
  MaintenanceType,
  MaintenanceStatus,
  NotificationType,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const now = new Date();
const days = (n: number) => new Date(now.getTime() + n * 86_400_000);
const hours = (n: number) => new Date(now.getTime() + n * 3_600_000);

const locations = {
  Karachi: { name: "Karachi", address: "Port Qasim Industrial Area, Karachi", lat: 24.8607, lng: 67.0011 },
  Lahore: { name: "Lahore", address: "Ravi Road Logistics Hub, Lahore", lat: 31.5204, lng: 74.3587 },
  Islamabad: { name: "Islamabad", address: "I-9 Industrial Area, Islamabad", lat: 33.6844, lng: 73.0479 },
  Rawalpindi: { name: "Rawalpindi", address: "Committee Chowk, Rawalpindi", lat: 33.5651, lng: 73.0169 },
  Faisalabad: { name: "Faisalabad", address: "Sargodha Road, Faisalabad", lat: 31.4187, lng: 73.0791 },
  Multan: { name: "Multan", address: "Vehari Road, Multan", lat: 30.1575, lng: 71.5249 },
  Hyderabad: { name: "Hyderabad", address: "Auto Bhan Road, Hyderabad", lat: 25.396, lng: 68.3578 },
  Sukkur: { name: "Sukkur", address: "Bypass Road, Sukkur", lat: 27.7052, lng: 68.8574 },
  Peshawar: { name: "Peshawar", address: "Ring Road, Peshawar", lat: 34.0151, lng: 71.5249 },
  Quetta: { name: "Quetta", address: "Sariab Road, Quetta", lat: 30.1798, lng: 66.975 },
  Sialkot: { name: "Sialkot", address: "Daska Road, Sialkot", lat: 32.4945, lng: 74.5229 },
} as const;

type LocationKey = keyof typeof locations;

type TripSeed = {
  tripNumber: string;
  vehicleIndex: number;
  driverIndex: number;
  origin: LocationKey;
  destination: LocationKey;
  status: TripStatus;
  scheduledStart: Date;
  startedAt?: Date;
  completedAt?: Date;
  distanceKm: number;
  cargo: string;
  weightKg: number;
  current?: { lat: number; lng: number };
  notes?: string;
};

async function main() {
  console.log("Clearing existing data...");
  await prisma.tripStatusHistory.deleteMany();
  await prisma.deliveryProof.deleteMany();
  await prisma.tripLocation.deleteMany();
  await prisma.fuelLog.deleteMany();
  await prisma.maintenance.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.trip.deleteMany();
  await prisma.driverProfile.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.user.deleteMany();

  console.log("Creating users...");
  const [adminHash, dispatcherHash, driverHash] = await Promise.all([
    bcrypt.hash("Admin@123", 12),
    bcrypt.hash("Dispatcher@123", 12),
    bcrypt.hash("Driver@123", 12),
  ]);

  const admin = await prisma.user.create({
    data: {
      name: "Abdullah Zafar",
      email: "admin@fleetflow.pk",
      passwordHash: adminHash,
      role: Role.ADMIN,
      phone: "+92 300 1234567",
    },
  });

  const dispatcher = await prisma.user.create({
    data: {
      name: "Ayesha Khan",
      email: "dispatcher@fleetflow.pk",
      passwordHash: dispatcherHash,
      role: Role.DISPATCHER,
      phone: "+92 321 7654321",
    },
  });

  const driverSeeds = [
    { name: "Muhammad Bilal", email: "driver1@fleetflow.pk", phone: "+92 301 2345671", license: "LHR-DL-44821", address: "Township, Lahore", status: DriverStatus.ON_TRIP },
    { name: "Ali Raza", email: "driver2@fleetflow.pk", phone: "+92 302 3456782", license: "KHI-DL-77120", address: "Gulshan-e-Iqbal, Karachi", status: DriverStatus.ON_TRIP },
    { name: "Usman Tariq", email: "driver3@fleetflow.pk", phone: "+92 303 4567893", license: "ISB-DL-33214", address: "G-11, Islamabad", status: DriverStatus.AVAILABLE },
    { name: "Hamza Sheikh", email: "driver4@fleetflow.pk", phone: "+92 304 5678904", license: "FSD-DL-90876", address: "Peoples Colony, Faisalabad", status: DriverStatus.AVAILABLE },
    { name: "Imran Hussain", email: "driver5@fleetflow.pk", phone: "+92 305 6789015", license: "MUL-DL-55109", address: "Shah Rukn-e-Alam, Multan", status: DriverStatus.AVAILABLE },
    { name: "Zain Abbas", email: "driver6@fleetflow.pk", phone: "+92 306 7890126", license: "PEW-DL-11045", address: "Hayatabad, Peshawar", status: DriverStatus.AVAILABLE },
  ];

  const driverUsers = await Promise.all(
    driverSeeds.map((driver) =>
      prisma.user.create({
        data: {
          name: driver.name,
          email: driver.email,
          passwordHash: driverHash,
          role: Role.DRIVER,
          phone: driver.phone,
        },
      }),
    ),
  );

  const driverProfiles = await Promise.all(
    driverSeeds.map((driver, index) =>
      prisma.driverProfile.create({
        data: {
          userId: driverUsers[index].id,
          licenseNumber: driver.license,
          licenseExpiry: days(180 + index * 40),
          phone: driver.phone,
          address: driver.address,
          emergencyContact: `+92 3${index + 1}0 998877${index}`,
          status: driver.status,
        },
      }),
    ),
  );

  console.log("Creating vehicles...");
  const vehicleSeeds = [
    { plateNumber: "KHI-4821", type: VehicleType.TRUCK, make: "Hino", model: "500 Series", year: 2021, capacityKg: 12000, odometerKm: 184500, status: VehicleStatus.ON_TRIP, insuranceExpiry: days(120), lastServiceAt: days(-20) },
    { plateNumber: "LHR-7734", type: VehicleType.MINI_TRUCK, make: "Isuzu", model: "NPR", year: 2020, capacityKg: 5000, odometerKm: 224800, status: VehicleStatus.ON_TRIP, insuranceExpiry: days(45), lastServiceAt: days(-35) },
    { plateNumber: "ISB-2190", type: VehicleType.PICKUP, make: "Toyota", model: "Hilux", year: 2022, capacityKg: 1200, odometerKm: 76500, status: VehicleStatus.AVAILABLE, insuranceExpiry: days(210), lastServiceAt: days(-12) },
    { plateNumber: "KHI-9012", type: VehicleType.VAN, make: "Suzuki", model: "Bolan", year: 2019, capacityKg: 800, odometerKm: 312600, status: VehicleStatus.MAINTENANCE, insuranceExpiry: days(30), lastServiceAt: days(-90) },
    { plateNumber: "MUL-3345", type: VehicleType.TRUCK, make: "Hino", model: "300 Series", year: 2023, capacityKg: 8000, odometerKm: 58200, status: VehicleStatus.AVAILABLE, insuranceExpiry: days(300), lastServiceAt: days(-15) },
    { plateNumber: "FSD-6678", type: VehicleType.VAN, make: "Daihatsu", model: "Gran Max", year: 2021, capacityKg: 1000, odometerKm: 142300, status: VehicleStatus.AVAILABLE, insuranceExpiry: days(75), lastServiceAt: days(-28) },
    { plateNumber: "HYD-5521", type: VehicleType.TRUCK, make: "Isuzu", model: "FVR", year: 2018, capacityKg: 15000, odometerKm: 401200, status: VehicleStatus.AVAILABLE, insuranceExpiry: days(15), lastServiceAt: days(-55) },
    { plateNumber: "PEW-8843", type: VehicleType.TRUCK, make: "Mitsubishi", model: "Fuso", year: 2017, capacityKg: 10000, odometerKm: 489000, status: VehicleStatus.OUT_OF_SERVICE, insuranceExpiry: days(-10), lastServiceAt: days(-120) },
  ];

  const vehicles = await Promise.all(
    vehicleSeeds.map((vehicle) => prisma.vehicle.create({ data: vehicle })),
  );

  console.log("Creating trips...");
  const tripSeeds: TripSeed[] = [
    { tripNumber: "TRP-2026-001", vehicleIndex: 2, driverIndex: 2, origin: "Karachi", destination: "Lahore", status: TripStatus.COMPLETED, scheduledStart: days(-12), startedAt: days(-12), completedAt: days(-11), distanceKm: 1240, cargo: "Consumer electronics", weightKg: 900 },
    { tripNumber: "TRP-2026-002", vehicleIndex: 1, driverIndex: 1, origin: "Lahore", destination: "Islamabad", status: TripStatus.COMPLETED, scheduledStart: days(-10), startedAt: days(-10), completedAt: days(-10), distanceKm: 380, cargo: "Textile bales", weightKg: 3200 },
    { tripNumber: "TRP-2026-003", vehicleIndex: 4, driverIndex: 3, origin: "Islamabad", destination: "Peshawar", status: TripStatus.COMPLETED, scheduledStart: days(-8), startedAt: days(-8), completedAt: days(-8), distanceKm: 180, cargo: "Pharmaceutical supplies", weightKg: 2100 },
    { tripNumber: "TRP-2026-004", vehicleIndex: 5, driverIndex: 4, origin: "Karachi", destination: "Hyderabad", status: TripStatus.COMPLETED, scheduledStart: days(-7), startedAt: days(-7), completedAt: days(-7), distanceKm: 165, cargo: "FMCG cartons", weightKg: 750 },
    { tripNumber: "TRP-2026-005", vehicleIndex: 6, driverIndex: 5, origin: "Multan", destination: "Faisalabad", status: TripStatus.COMPLETED, scheduledStart: days(-6), startedAt: days(-6), completedAt: days(-6), distanceKm: 350, cargo: "Agricultural equipment", weightKg: 6800 },
    { tripNumber: "TRP-2026-006", vehicleIndex: 1, driverIndex: 1, origin: "Lahore", destination: "Sialkot", status: TripStatus.COMPLETED, scheduledStart: days(-5), startedAt: days(-5), completedAt: days(-5), distanceKm: 130, cargo: "Sports goods", weightKg: 1800 },
    { tripNumber: "TRP-2026-007", vehicleIndex: 2, driverIndex: 2, origin: "Faisalabad", destination: "Multan", status: TripStatus.COMPLETED, scheduledStart: days(-4), startedAt: days(-4), completedAt: days(-4), distanceKm: 350, cargo: "Cotton yarn", weightKg: 850 },
    { tripNumber: "TRP-2026-008", vehicleIndex: 0, driverIndex: 0, origin: "Karachi", destination: "Sukkur", status: TripStatus.COMPLETED, scheduledStart: days(-3), startedAt: days(-3), completedAt: days(-3), distanceKm: 470, cargo: "Industrial machinery", weightKg: 9200 },
    { tripNumber: "TRP-2026-009", vehicleIndex: 4, driverIndex: 3, origin: "Islamabad", destination: "Lahore", status: TripStatus.COMPLETED, scheduledStart: days(-2), startedAt: days(-2), completedAt: days(-2), distanceKm: 380, cargo: "Office equipment", weightKg: 1400 },
    { tripNumber: "TRP-2026-010", vehicleIndex: 6, driverIndex: 5, origin: "Lahore", destination: "Multan", status: TripStatus.COMPLETED, scheduledStart: days(-1), startedAt: days(-1), completedAt: days(-1), distanceKm: 350, cargo: "FMCG cartons", weightKg: 7300 },
    { tripNumber: "TRP-2026-011", vehicleIndex: 0, driverIndex: 0, origin: "Karachi", destination: "Islamabad", status: TripStatus.IN_PROGRESS, scheduledStart: hours(-4), startedAt: hours(-3), distanceKm: 1200, cargo: "Pharmaceutical supplies", weightKg: 8800, current: { lat: 28.421, lng: 69.59 }, notes: "Driver reported clear weather near Sukkur." },
    { tripNumber: "TRP-2026-012", vehicleIndex: 1, driverIndex: 1, origin: "Lahore", destination: "Faisalabad", status: TripStatus.IN_PROGRESS, scheduledStart: hours(-2), startedAt: hours(-1), distanceKm: 180, cargo: "Textile bales", weightKg: 3900, current: { lat: 31.713, lng: 73.985 }, notes: "Loaded and departed from Ravi Road hub." },
    { tripNumber: "TRP-2026-013", vehicleIndex: 2, driverIndex: 2, origin: "Karachi", destination: "Quetta", status: TripStatus.SCHEDULED, scheduledStart: days(2), distanceKm: 700, cargo: "FMCG cartons", weightKg: 900 },
    { tripNumber: "TRP-2026-014", vehicleIndex: 4, driverIndex: 3, origin: "Islamabad", destination: "Multan", status: TripStatus.SCHEDULED, scheduledStart: days(3), distanceKm: 600, cargo: "Pharmaceutical supplies", weightKg: 2200 },
    { tripNumber: "TRP-2026-015", vehicleIndex: 5, driverIndex: 4, origin: "Lahore", destination: "Karachi", status: TripStatus.SCHEDULED, scheduledStart: days(5), distanceKm: 1240, cargo: "Consumer electronics", weightKg: 820 },
    { tripNumber: "TRP-2026-016", vehicleIndex: 6, driverIndex: 5, origin: "Peshawar", destination: "Islamabad", status: TripStatus.SCHEDULED, scheduledStart: days(6), distanceKm: 180, cargo: "General cargo", weightKg: 6100 },
    { tripNumber: "TRP-2026-017", vehicleIndex: 7, driverIndex: 0, origin: "Hyderabad", destination: "Karachi", status: TripStatus.CANCELLED, scheduledStart: days(1), distanceKm: 165, cargo: "FMCG cartons", weightKg: 500, notes: "Customer postponed the shipment." },
    { tripNumber: "TRP-2026-018", vehicleIndex: 1, driverIndex: 1, origin: "Sialkot", destination: "Lahore", status: TripStatus.COMPLETED, scheduledStart: days(-9), startedAt: days(-9), completedAt: days(-9), distanceKm: 130, cargo: "Sports goods", weightKg: 1700 },
  ];

  const trips: Array<{ id: string; seed: TripSeed }> = [];

  for (const seed of tripSeeds) {
    const origin = locations[seed.origin];
    const destination = locations[seed.destination];
    const createdAt = new Date(seed.scheduledStart.getTime() - 86_400_000);

    const trip = await prisma.trip.create({
      data: {
        tripNumber: seed.tripNumber,
        vehicleId: vehicles[seed.vehicleIndex].id,
        driverId: driverProfiles[seed.driverIndex].id,
        createdById: dispatcher.id,
        originName: origin.name,
        originAddress: origin.address,
        originLat: origin.lat,
        originLng: origin.lng,
        destinationName: destination.name,
        destinationAddress: destination.address,
        destinationLat: destination.lat,
        destinationLng: destination.lng,
        currentLat: seed.current?.lat ?? (seed.status === TripStatus.COMPLETED ? destination.lat : origin.lat),
        currentLng: seed.current?.lng ?? (seed.status === TripStatus.COMPLETED ? destination.lng : origin.lng),
        status: seed.status,
        scheduledStart: seed.scheduledStart,
        startedAt: seed.startedAt,
        completedAt: seed.completedAt,
        distanceKm: seed.distanceKm,
        cargoDescription: seed.cargo,
        cargoWeightKg: seed.weightKg,
        notes: seed.notes,
        createdAt,
      },
    });

    trips.push({ id: trip.id, seed });

    const history: Array<{
      tripId: string;
      status: TripStatus;
      changedById: string;
      note: string;
      createdAt: Date;
    }> = [
      { tripId: trip.id, status: TripStatus.SCHEDULED, changedById: dispatcher.id, note: "Trip created and scheduled.", createdAt },
    ];
    if (seed.startedAt) {
      history.push({ tripId: trip.id, status: TripStatus.IN_PROGRESS, changedById: driverUsers[seed.driverIndex].id, note: "Trip started by driver.", createdAt: seed.startedAt });
    }
    if (seed.completedAt) {
      history.push({ tripId: trip.id, status: TripStatus.COMPLETED, changedById: driverUsers[seed.driverIndex].id, note: "Delivery completed.", createdAt: seed.completedAt });
    }
    if (seed.status === TripStatus.CANCELLED) {
      history.push({ tripId: trip.id, status: TripStatus.CANCELLED, changedById: dispatcher.id, note: "Trip cancelled by dispatcher.", createdAt: new Date(seed.scheduledStart.getTime() - 3_600_000) });
    }
    await prisma.tripStatusHistory.createMany({ data: history });

    const locationRows: Array<{
      tripId: string;
      lat: number;
      lng: number;
      speedKph: number;
      recordedAt: Date;
    }> = [
      { tripId: trip.id, lat: origin.lat, lng: origin.lng, speedKph: 0, recordedAt: seed.startedAt ?? seed.scheduledStart },
    ];
    if (seed.current) {
      locationRows.push({ tripId: trip.id, lat: seed.current.lat, lng: seed.current.lng, speedKph: 62, recordedAt: hours(-1) });
    }
    if (seed.status === TripStatus.COMPLETED) {
      locationRows.push({ tripId: trip.id, lat: destination.lat, lng: destination.lng, speedKph: 0, recordedAt: seed.completedAt ?? seed.scheduledStart });
      await prisma.deliveryProof.create({
        data: {
          tripId: trip.id,
          recipientName: ["Faisal Traders", "Al-Madina Textiles", "City Pharma", "Metro Mart", "Agri Centre", "Sialkot Sports Co.", "Noor Cotton", "Indus Machinery", "Tech Supplies", "FMCG Depot", "Sialkot Sports Co."][seed.tripNumber.charCodeAt(seed.tripNumber.length - 1) % 11],
          recipientPhone: "+92 300 5556677",
          deliveredAt: seed.completedAt ?? seed.scheduledStart,
          notes: "Shipment received in good condition.",
        },
      });
    }
    if (locationRows.length) {
      await prisma.tripLocation.createMany({ data: locationRows });
    }
  }

  console.log("Creating fuel logs...");
  const completedTrips = trips.filter((trip) => trip.seed.status === TripStatus.COMPLETED);
  for (const [index, trip] of completedTrips.entries()) {
    const seed = trip.seed;
    const liters = Math.round(seed.distanceKm / 4.2);
    await prisma.fuelLog.create({
      data: {
        vehicleId: vehicles[seed.vehicleIndex].id,
        tripId: trip.id,
        createdById: driverUsers[seed.driverIndex].id,
        logDate: seed.startedAt ?? seed.scheduledStart,
        liters,
        pricePerLiter: 285,
        totalCost: liters * 285,
        odometerKm: vehicleSeeds[seed.vehicleIndex].odometerKm - (completedTrips.length - index) * 1200,
        stationName: ["PSO", "Shell", "Total Parco", "Attock Petroleum"][index % 4],
      },
    });
  }

  console.log("Creating maintenance records...");
  const maintenanceSeeds = [
    { vehicleIndex: 3, type: MaintenanceType.OIL_CHANGE, description: "Engine oil and filter replacement", scheduledDate: days(-2), status: MaintenanceStatus.OVERDUE, vendor: "Suzuki Service Centre" },
    { vehicleIndex: 7, type: MaintenanceType.REPAIR, description: "Gearbox inspection and repair", scheduledDate: days(-5), status: MaintenanceStatus.IN_PROGRESS, vendor: "Fuso Heavy Motors", odometerKm: 489000 },
    { vehicleIndex: 0, type: MaintenanceType.INSPECTION, description: "Annual fitness inspection", scheduledDate: days(3), status: MaintenanceStatus.SCHEDULED, vendor: "Hino Care" },
    { vehicleIndex: 1, type: MaintenanceType.TYRES, description: "Replace front tyres", scheduledDate: days(7), status: MaintenanceStatus.SCHEDULED, vendor: "General Tyre" },
    { vehicleIndex: 2, type: MaintenanceType.PREVENTIVE, description: "20,000 km preventive service", scheduledDate: days(-20), completedDate: days(-20), status: MaintenanceStatus.COMPLETED, cost: 45000, vendor: "Toyota Motors", odometerKm: 74000 },
    { vehicleIndex: 4, type: MaintenanceType.OIL_CHANGE, description: "Oil change and brake check", scheduledDate: days(-15), completedDate: days(-15), status: MaintenanceStatus.COMPLETED, cost: 18000, vendor: "Hino Care", odometerKm: 56000 },
    { vehicleIndex: 5, type: MaintenanceType.REPAIR, description: "Suspension repair", scheduledDate: days(-30), completedDate: days(-30), status: MaintenanceStatus.COMPLETED, cost: 65000, vendor: "Daihatsu Workshop", odometerKm: 138000 },
    { vehicleIndex: 6, type: MaintenanceType.INSPECTION, description: "Pre-trip safety inspection", scheduledDate: days(1), status: MaintenanceStatus.SCHEDULED, vendor: "Isuzu Service" },
  ];

  for (const item of maintenanceSeeds) {
    await prisma.maintenance.create({
      data: {
        vehicleId: vehicles[item.vehicleIndex].id,
        createdById: admin.id,
        type: item.type,
        description: item.description,
        scheduledDate: item.scheduledDate,
        completedDate: item.completedDate,
        cost: item.cost,
        vendor: item.vendor,
        odometerKm: item.odometerKm,
        status: item.status,
      },
    });
  }

  console.log("Creating notifications...");
  const scheduledTrip = trips.find((trip) => trip.seed.tripNumber === "TRP-2026-013");
  const activeTrip = trips.find((trip) => trip.seed.tripNumber === "TRP-2026-011");
  await prisma.notification.createMany({
    data: [
      { userId: admin.id, type: NotificationType.MAINTENANCE_OVERDUE, title: "Overdue maintenance", message: "Suzuki Bolan (KHI-9012) has an overdue oil change.", link: "/maintenance", isRead: false },
      { userId: admin.id, type: NotificationType.MAINTENANCE_DUE, title: "Maintenance due in 3 days", message: "Hino 500 (KHI-4821) is due for annual inspection.", link: "/maintenance", isRead: false },
      ...(scheduledTrip
        ? [{ userId: dispatcher.id, type: NotificationType.TRIP_ASSIGNED, title: "Trip assigned", message: `Trip ${scheduledTrip.seed.tripNumber} has been assigned to Ali Raza.`, link: `/trips/${scheduledTrip.id}`, isRead: false }]
        : []),
      ...(activeTrip
        ? [{ userId: driverUsers[0].id, type: NotificationType.TRIP_ASSIGNED, title: "New trip assigned", message: `You are assigned to ${activeTrip.seed.tripNumber} (Karachi to Islamabad).`, link: `/trips/${activeTrip.id}`, isRead: false }]
        : []),
      { userId: driverUsers[1].id, type: NotificationType.GENERAL, title: "Welcome to FleetFlow", message: "Your driver account is active. Check your assigned trips before departure.", link: "/trips", isRead: true },
    ],
  });

  console.log("Seed complete.");
  console.log("Demo accounts:");
  console.log("  Admin:      admin@fleetflow.pk / Admin@123");
  console.log("  Dispatcher: dispatcher@fleetflow.pk / Dispatcher@123");
  console.log("  Driver:     driver1@fleetflow.pk / Driver@123");
}

async function runWithRetry(attempts = 4) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await main();
      return;
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      const message = error instanceof Error ? error.message : "";
      const retryable =
        ["P1001", "P1002", "P1017"].includes(code ?? "") ||
        /Can't reach database server|Connection pool|SELF_SIGNED_CERT|ECONNRESET|ETIMEDOUT/i.test(message);

      if (!retryable || attempt === attempts) throw error;
      console.warn(`Seed hit a transient database error (attempt ${attempt}/${attempts}); retrying...`);
      await new Promise((resolve) => setTimeout(resolve, 1_000 * attempt));
    }
  }
}

runWithRetry()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
