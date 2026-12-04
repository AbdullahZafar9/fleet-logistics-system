import ExcelJS from "exceljs";
import { Role } from "@prisma/client";
import { format } from "date-fns";

import { requireApiRole } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { prisma } from "@/lib/db";

const HEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF0F172A" },
};

const HEADER_FONT: Partial<ExcelJS.Font> = {
  bold: true,
  color: { argb: "FFFBBF24" },
  size: 11,
};

function styleHeader(sheet: ExcelJS.Worksheet) {
  const header = sheet.getRow(1);
  header.height = 22;
  header.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = HEADER_FONT;
    cell.alignment = { vertical: "middle" };
  });
  sheet.views = [{ state: "frozen", ySplit: 1 }];
}

export async function GET(request: Request) {
  const auth = await requireApiRole([Role.ADMIN, Role.DISPATCHER]);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") ?? "trips";
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const dateFilter =
    from || to
      ? {
          gte: from ? new Date(from) : undefined,
          lte: to ? new Date(to) : undefined,
        }
      : undefined;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "FleetFlow";
  workbook.created = new Date();

  if (type === "trips") {
    const sheet = workbook.addWorksheet("Trips");
    sheet.columns = [
      { header: "Trip #", key: "tripNumber", width: 16 },
      { header: "Scheduled", key: "scheduled", width: 20 },
      { header: "Vehicle", key: "vehicle", width: 14 },
      { header: "Driver", key: "driver", width: 22 },
      { header: "Origin", key: "origin", width: 16 },
      { header: "Destination", key: "destination", width: 16 },
      { header: "Status", key: "status", width: 14 },
      { header: "Distance (km)", key: "distance", width: 14 },
      { header: "Cargo", key: "cargo", width: 26 },
      { header: "Cargo (kg)", key: "weight", width: 12 },
    ];

    const trips = await prisma.trip.findMany({
      where: dateFilter ? { scheduledStart: dateFilter } : undefined,
      orderBy: { scheduledStart: "desc" },
      include: {
        vehicle: { select: { plateNumber: true } },
        driver: { select: { user: { select: { name: true } } } },
      },
    });

    trips.forEach((trip) => {
      sheet.addRow({
        tripNumber: trip.tripNumber,
        scheduled: format(trip.scheduledStart, "dd MMM yyyy HH:mm"),
        vehicle: trip.vehicle.plateNumber,
        driver: trip.driver.user.name,
        origin: trip.originName,
        destination: trip.destinationName,
        status: trip.status.replaceAll("_", " "),
        distance: trip.distanceKm ?? 0,
        cargo: trip.cargoDescription ?? "—",
        weight: trip.cargoWeightKg ?? 0,
      });
    });

    styleHeader(sheet);
    sheet.getColumn("distance").numFmt = "#,##0";
    sheet.getColumn("weight").numFmt = "#,##0";
    sheet.autoFilter = { from: "A1", to: "J1" };
  } else if (type === "fuel") {
    const sheet = workbook.addWorksheet("Fuel logs");
    sheet.columns = [
      { header: "Date", key: "date", width: 18 },
      { header: "Vehicle", key: "vehicle", width: 14 },
      { header: "Trip #", key: "trip", width: 16 },
      { header: "Litres", key: "liters", width: 12 },
      { header: "Price / L", key: "price", width: 12 },
      { header: "Total (PKR)", key: "total", width: 14 },
      { header: "Odometer", key: "odometer", width: 12 },
      { header: "Station", key: "station", width: 18 },
      { header: "Logged by", key: "loggedBy", width: 22 },
    ];

    const logs = await prisma.fuelLog.findMany({
      where: dateFilter ? { logDate: dateFilter } : undefined,
      orderBy: { logDate: "desc" },
      include: {
        vehicle: { select: { plateNumber: true } },
        trip: { select: { tripNumber: true } },
        createdBy: { select: { name: true } },
      },
    });

    logs.forEach((log) => {
      sheet.addRow({
        date: format(log.logDate, "dd MMM yyyy"),
        vehicle: log.vehicle.plateNumber,
        trip: log.trip?.tripNumber ?? "—",
        liters: log.liters,
        price: log.pricePerLiter,
        total: log.totalCost,
        odometer: log.odometerKm,
        station: log.stationName ?? "—",
        loggedBy: log.createdBy.name,
      });
    });

    const totalRow = sheet.addRow({
      station: "TOTAL",
      liters: logs.reduce((sum, log) => sum + log.liters, 0),
      total: logs.reduce((sum, log) => sum + log.totalCost, 0),
    });
    totalRow.font = { bold: true };

    styleHeader(sheet);
    sheet.getColumn("liters").numFmt = "#,##0.0";
    sheet.getColumn("price").numFmt = "#,##0";
    sheet.getColumn("total").numFmt = "#,##0";
    sheet.getColumn("odometer").numFmt = "#,##0";
    sheet.autoFilter = { from: "A1", to: "I1" };
  } else if (type === "maintenance") {
    const sheet = workbook.addWorksheet("Maintenance");
    sheet.columns = [
      { header: "Vehicle", key: "vehicle", width: 14 },
      { header: "Type", key: "type", width: 16 },
      { header: "Description", key: "description", width: 34 },
      { header: "Scheduled", key: "scheduled", width: 16 },
      { header: "Completed", key: "completed", width: 16 },
      { header: "Status", key: "status", width: 14 },
      { header: "Cost (PKR)", key: "cost", width: 14 },
      { header: "Vendor", key: "vendor", width: 24 },
    ];

    const records = await prisma.maintenance.findMany({
      where: dateFilter ? { scheduledDate: dateFilter } : undefined,
      orderBy: { scheduledDate: "desc" },
      include: { vehicle: { select: { plateNumber: true } } },
    });

    records.forEach((record) => {
      sheet.addRow({
        vehicle: record.vehicle.plateNumber,
        type: record.type.replaceAll("_", " "),
        description: record.description,
        scheduled: format(record.scheduledDate, "dd MMM yyyy"),
        completed: record.completedDate ? format(record.completedDate, "dd MMM yyyy") : "—",
        status: record.status.replaceAll("_", " "),
        cost: record.cost ?? 0,
        vendor: record.vendor ?? "—",
      });
    });

    styleHeader(sheet);
    sheet.getColumn("cost").numFmt = "#,##0";
    sheet.autoFilter = { from: "A1", to: "H1" };
  } else {
    return jsonError("Unknown report type. Use trips, fuel or maintenance.", 400);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const filename = `fleetflow-${type}-${format(new Date(), "yyyy-MM-dd")}.xlsx`;

  return new Response(buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
