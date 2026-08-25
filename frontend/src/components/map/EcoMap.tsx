import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, Polyline, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { WasteReport, Vehicle, Zone, CollectionRoute } from '../../types/types';
import { Truck, AlertTriangle, ShieldCheck, MapPin, Navigation } from 'lucide-react';

interface EcoMapProps {
  reports?: WasteReport[];
  vehicles?: Vehicle[];
  zones?: Zone[];
  routes?: CollectionRoute[];
  center?: [number, number];
  zoom?: number;
  onLocationSelect?: (lat: number, lng: number) => void;
  selectedLocation?: [number, number] | null;
  interactive?: boolean;
  onAssignVehicleClick?: (report: WasteReport) => void;
}

// Custom Leaflet Icons
const createSeverityIcon = (severity: string, isSelected: boolean = false) => {
  let color = '#3b82f6'; // LOW
  if (severity === 'CRITICAL') color = '#ef4444';
  else if (severity === 'HIGH') color = '#f97316';
  else if (severity === 'MEDIUM') color = '#eab308';

  return L.divIcon({
    className: 'custom-report-pin',
    html: `
      <div style="
        background: ${color};
        width: ${isSelected ? '24px' : '18px'};
        height: ${isSelected ? '24px' : '18px'};
        border-radius: 50%;
        border: 2px solid white;
        box-shadow: 0 0 12px ${color};
        display: flex;
        align-items: center;
        justify-content: center;
        transition: transform 0.2s ease;
      ">
        <div style="background: white; width: 6px; height: 6px; border-radius: 50%;"></div>
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });
};

const createTruckIcon = (status: string) => {
  let color = '#22c55e'; // AVAILABLE
  if (status === 'COLLECTING') color = '#3b82f6';
  else if (status === 'MAINTENANCE') color = '#ef4444';

  return L.divIcon({
    className: 'custom-truck-pin',
    html: `
      <div style="
        background: #0f172a;
        border: 2px solid ${color};
        padding: 4px;
        border-radius: 8px;
        color: white;
        box-shadow: 0 0 15px ${color};
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/>
          <path d="M15 18H9"/>
          <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/>
          <circle cx="17" cy="18" r="2"/>
          <circle cx="7" cy="18" r="2"/>
        </svg>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16]
  });
};

// Location picker click listener component
const LocationPicker: React.FC<{ onSelect: (lat: number, lng: number) => void }> = ({ onSelect }) => {
  useMapEvents({
    click(e) {
      onSelect(e.latlng.lat, e.latlng.lng);
    }
  });
  return null;
};

// Component to fetch and render actual road route geometries
const RealRoadPolyline: React.FC<{ route: CollectionRoute }> = ({ route }) => {
  const [roadPoints, setRoadPoints] = useState<[number, number][]>([]);

  useEffect(() => {
    if (!route.stops || route.stops.length === 0) return;

    const coordinates = [
      { lat: route.depotLat || 23.0225, lng: route.depotLng || 72.5714 },
      ...route.stops.map(s => ({ lat: s.latitude, lng: s.longitude })),
      { lat: route.depotLat || 23.0225, lng: route.depotLng || 72.5714 }
    ];

    const coordString = coordinates.map(c => `${c.lng},${c.lat}`).join(';');
    const url = `https://router.project-osrm.org/route/v1/driving/${coordString}?overview=full&geometries=geojson`;

    let active = true;
    fetch(url)
      .then(res => res.json())
      .then(data => {
        if (active && data.routes && data.routes[0]?.geometry?.coordinates) {
          // OSRM returns [lng, lat], convert to Leaflet's [lat, lng]
          const mappedPoints: [number, number][] = data.routes[0].geometry.coordinates.map(
            (coord: [number, number]) => [coord[1], coord[0]] as [number, number]
          );
          setRoadPoints(mappedPoints);
        }
      })
      .catch(err => {
        console.warn('OSRM routing failed, falling back to straight lines:', err);
        const straightPoints: [number, number][] = coordinates.map(c => [c.lat, c.lng]);
        setRoadPoints(straightPoints);
      });

    return () => {
      active = false;
    };
  }, [route]);

  if (roadPoints.length === 0) return null;

  return (
    <Polyline
      positions={roadPoints}
      pathOptions={{
        color: '#38bdf8',
        weight: 4.5,
        dashArray: route.isFallbackOptimization ? '8, 8' : undefined,
        opacity: 0.9,
        lineJoin: 'round',
        lineCap: 'round'
      }}
    />
  );
};

export const EcoMap: React.FC<EcoMapProps> = ({
  reports = [],
  vehicles = [],
  zones = [],
  routes = [],
  center = [23.0225, 72.5714], // Default Ahmedabad Center
  zoom = 12,
  onLocationSelect,
  selectedLocation,
  onAssignVehicleClick
}) => {
  return (
    <div className="w-full h-full min-h-[400px] rounded-2xl overflow-hidden border border-slate-800 shadow-2xl relative">
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom={true}
        className="w-full h-full z-10"
      >
        <TileLayer
          attribution='&copy; <a href="https://carto.com/">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />

        {/* Location Selector Click Handler */}
        {onLocationSelect && <LocationPicker onSelect={onLocationSelect} />}

        {/* Selected Location Marker */}
        {selectedLocation && (
          <Marker
            position={selectedLocation}
            icon={L.divIcon({
              html: `<div style="background: #10b981; width: 22px; height: 22px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 20px #10b981;"></div>`,
              iconSize: [22, 22],
              iconAnchor: [11, 11]
            })}
          >
            <Popup>
              <div className="text-xs p-1">
                <p className="font-bold text-emerald-400">Selected Location</p>
                <p className="text-slate-300">{selectedLocation[0].toFixed(4)}, {selectedLocation[1].toFixed(4)}</p>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Hotspot Circles */}
        {zones.map((zone) => {
          let circleColor = '#3b82f6';
          if (zone.currentRiskLevel === 'CRITICAL' || zone.hotspotProbability >= 0.75) circleColor = '#ef4444';
          else if (zone.currentRiskLevel === 'HIGH' || zone.hotspotProbability >= 0.5) circleColor = '#f97316';
          else if (zone.currentRiskLevel === 'MEDIUM') circleColor = '#eab308';

          return (
            <Circle
              key={zone._id || zone.zoneId}
              center={[zone.centerLat, zone.centerLng]}
              radius={800 + zone.recentReportCount * 60}
              pathOptions={{
                color: circleColor,
                fillColor: circleColor,
                fillOpacity: 0.15,
                weight: zone.hotspotProbability >= 0.7 ? 2 : 1
              }}
            >
              <Popup>
                <div className="p-2 text-xs text-white max-w-xs">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-sm text-slate-100">{zone.name}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                      circleColor === '#ef4444' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    }`}>
                      {zone.currentRiskLevel} RISK
                    </span>
                  </div>
                  <p className="text-slate-300 mb-1">Zone ID: {zone.zoneId}</p>
                  <p className="text-slate-300">Hotspot Probability: <strong className="text-emerald-400">{Math.round(zone.hotspotProbability * 100)}%</strong></p>
                  <p className="text-slate-300">Recent Reports: <strong>{zone.recentReportCount}</strong></p>
                  <p className="text-slate-300">Hist. Waste Avg: <strong>{zone.historicalWasteAvg} kg/day</strong></p>
                </div>
              </Popup>
            </Circle>
          );
        })}

        {/* Collection Route Polylines */}
        {routes.map((route) => {
          if (!route.stops || route.stops.length === 0) return null;
          return (
            <RealRoadPolyline
              key={route._id || route.routeId}
              route={route}
            />
          );
        })}

        {/* Waste Report Markers */}
        {reports.map((report) => (
          <Marker
            key={report._id || report.reportId}
            position={[report.latitude, report.longitude]}
            icon={createSeverityIcon(report.severity)}
          >
            <Popup>
              <div className="p-2 text-xs max-w-xs space-y-2">
                <div className="flex items-center justify-between border-b border-slate-700 pb-1.5">
                  <span className="font-bold text-emerald-400">Waste Report #{report.reportId}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    report.status === 'PENDING' ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'
                  }`}>
                    {report.status}
                  </span>
                </div>

                <div>
                  <span className="block font-semibold text-slate-200">{report.category} Waste</span>
                  <p className="text-slate-300 text-[11px] mt-0.5 line-clamp-2">{report.description}</p>
                </div>

                <div className="grid grid-cols-2 gap-1 text-[10px] bg-slate-800/60 p-1.5 rounded">
                  <div>Severity: <strong className="text-slate-100">{report.severity}</strong></div>
                  <div>Est. Waste: <strong className="text-slate-100">{report.estimatedWasteAmount} kg</strong></div>
                  <div>Priority Score: <strong className="text-amber-400">{report.priorityScore}/100</strong></div>
                  <div>Address: <span className="truncate block text-slate-400">{report.address}</span></div>
                </div>

                {onAssignVehicleClick && report.status === 'PENDING' && (
                  <button
                    onClick={() => onAssignVehicleClick(report)}
                    className="w-full mt-2 py-1.5 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg text-xs transition-colors"
                  >
                    Assign Vehicle Dispatch
                  </button>
                )}
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Vehicle Markers */}
        {vehicles.map((v) => (
          <Marker
            key={v._id || v.vehicleId}
            position={[v.currentLatitude, v.currentLongitude]}
            icon={createTruckIcon(v.status)}
          >
            <Popup>
              <div className="p-2 text-xs max-w-xs space-y-1">
                <div className="flex items-center justify-between font-bold text-slate-100 border-b border-slate-700 pb-1">
                  <span>{v.vehicleId} ({v.registrationNumber})</span>
                  <span className="text-emerald-400">{v.status}</span>
                </div>
                <p className="text-slate-300">Driver: <strong>{v.driverName || 'Assigned Driver'}</strong></p>
                <p className="text-slate-300">Type: <strong>{v.vehicleType}</strong></p>
                <p className="text-slate-300">Load: <strong>{v.currentLoadKg} / {v.capacityKg} kg</strong></p>
                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mt-1">
                  <div 
                    className="bg-emerald-500 h-full transition-all" 
                    style={{ width: `${Math.min(100, (v.currentLoadKg / v.capacityKg) * 100)}%` }} 
                  />
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

      </MapContainer>
    </div>
  );
};
