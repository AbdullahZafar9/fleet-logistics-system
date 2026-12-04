"use client";

import { Fragment, useEffect, useMemo } from "react";
import L from "leaflet";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

import type { LatLngTuple, MapTrip } from "./types";

const PAKISTAN_CENTER: LatLngTuple = [30.3753, 69.3451];

function pinIcon(color: string, glyph: string) {
  return L.divIcon({
    className: "fleetflow-marker",
    html: `<div style="
      width:30px;height:30px;border-radius:9999px;
      background:${color};border:3px solid #fff;
      box-shadow:0 6px 16px rgba(15,23,42,.35);
      display:flex;align-items:center;justify-content:center;
      color:#fff;font-size:13px;font-weight:700;line-height:1;
    ">${glyph}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -16],
  });
}

const originIcon = pinIcon("#10b981", "A");
const destinationIcon = pinIcon("#f43f5e", "B");
const truckIcon = pinIcon("#f59e0b", "▶");

function FitToTrips({ points }: { points: LatLngTuple[] }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 10);
      return;
    }
    map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 11 });
  }, [map, points]);

  return null;
}

export default function FleetMap({
  trips,
  showRouteLabels = true,
}: {
  trips: MapTrip[];
  showRouteLabels?: boolean;
}) {
  const points = useMemo<LatLngTuple[]>(() => {
    const all: LatLngTuple[] = [];
    trips.forEach((trip) => {
      all.push([trip.origin.lat, trip.origin.lng]);
      all.push([trip.destination.lat, trip.destination.lng]);
      all.push([trip.current.lat, trip.current.lng]);
    });
    return all.length ? all : [PAKISTAN_CENTER];
  }, [trips]);

  return (
    <MapContainer
      center={PAKISTAN_CENTER}
      zoom={5}
      scrollWheelZoom
      className="h-full w-full"
      style={{ height: "100%", width: "100%" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitToTrips points={points} />

      {trips.map((trip) => (
        <Fragment key={trip.id}>
          <Polyline
            positions={[
              [trip.origin.lat, trip.origin.lng],
              [trip.current.lat, trip.current.lng],
              [trip.destination.lat, trip.destination.lng],
            ]}
            pathOptions={{ color: "#0f172a", weight: 3, opacity: 0.55, dashArray: "8 8" }}
          />

          <Marker position={[trip.origin.lat, trip.origin.lng]} icon={originIcon}>
            <Popup>
              <strong>{trip.origin.name}</strong>
              <br />
              Pickup for {trip.tripNumber}
            </Popup>
          </Marker>

          <Marker position={[trip.destination.lat, trip.destination.lng]} icon={destinationIcon}>
            <Popup>
              <strong>{trip.destination.name}</strong>
              <br />
              Drop-off for {trip.tripNumber}
            </Popup>
          </Marker>

          <Marker position={[trip.current.lat, trip.current.lng]} icon={truckIcon}>
            <Popup>
              <strong>{trip.vehiclePlate}</strong> · {trip.tripNumber}
              <br />
              {trip.driverName}
              <br />
              {showRouteLabels ? (
                <>
                  {trip.origin.name} → {trip.destination.name}
                  <br />
                </>
              ) : null}
              {typeof trip.speedKph === "number" ? (
                <>
                  Last reported speed: {Math.round(trip.speedKph)} km/h
                  <br />
                </>
              ) : null}
              <span style={{ color: "#d97706", fontWeight: 600 }}>
                {trip.status.replaceAll("_", " ")}
              </span>
            </Popup>
          </Marker>
        </Fragment>
      ))}
    </MapContainer>
  );
}
