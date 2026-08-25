import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { useSocket } from '../contexts/SocketContext';
import { EcoMap } from '../components/map/EcoMap';
import { 
  Navigation, 
  CheckCircle2, 
  MapPin, 
  Truck, 
  Clock, 
  AlertTriangle, 
  Play, 
  Check, 
  RefreshCw,
  Fuel,
  Weight,
  Radio,
  ExternalLink
} from 'lucide-react';

export const DriverDashboard: React.FC = () => {
  const { user, updateProfile } = useAuth();
  const { socket } = useSocket();
  
  // Real-time states from MongoDB/REST
  const [activeTask, setActiveTask] = useState<any>(null);
  const [vehicle, setVehicle] = useState<any>(null);
  const [activeRoute, setActiveRoute] = useState<any>(null);
  const [vehiclesList, setVehiclesList] = useState<any[]>([]);
  
  // Telemetry & UI states
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [viewReportsOpen, setViewReportsOpen] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<'LIVE' | 'SEARCHING' | 'DENIED' | 'UNAVAILABLE'>('SEARCHING');
  const [driverLat, setDriverLat] = useState<number>(23.0310);
  const [driverLng, setDriverLng] = useState<number>(72.5580);
  const [lastGpsUpdate, setLastGpsUpdate] = useState<number>(Date.now());
  const [secondsAgo, setSecondsAgo] = useState(0);
  
  const watchIdRef = useRef<number | null>(null);

  const fetchTasks = async () => {
    if (!user) return;
    setFetching(true);
    try {
      const res = await api.get('/driver/tasks');
      if (res.data && res.data.success && res.data.tasks.length > 0) {
        const tasksList = res.data.tasks;
        // Sort by status order so active tasks come first
        tasksList.sort((a: any, b: any) => {
          const statusOrder = { 'ARRIVED': 1, 'EN_ROUTE': 2, 'ACCEPTED': 3, 'ASSIGNED': 4 };
          const orderA = statusOrder[a.status as keyof typeof statusOrder] || 99;
          const orderB = statusOrder[b.status as keyof typeof statusOrder] || 99;
          return orderA - orderB;
        });
        setActiveTask(tasksList[0]);
      } else {
        setActiveTask(null);
      }
    } catch (e) {
      console.error('Error fetching driver tasks:', e);
    } finally {
      setFetching(false);
    }
  };

  const fetchVehicle = async () => {
    if (!user) return;
    const vehicleId = user.assignedVehicleId || 'TRUCK-01';
    try {
      const res = await api.get(`/vehicles/${vehicleId}`);
      if (res.data && res.data.success) {
        setVehicle(res.data.vehicle);
      }
    } catch (e) {
      console.error('Error fetching driver vehicle:', e);
    }
  };

  const fetchVehiclesList = async () => {
    try {
      const res = await api.get('/vehicles');
      if (res.data && res.data.success) {
        setVehiclesList(res.data.vehicles);
      }
    } catch (e) {
      console.error('Error fetching vehicles:', e);
    }
  };

  const fetchActiveRoute = async (vId: string) => {
    if (!vId) return;
    try {
      const res = await api.get('/routes');
      if (res.data && res.data.success && res.data.routes) {
        const found = res.data.routes.find((r: any) => r.vehicleId === vId && r.status === 'ACTIVE');
        setActiveRoute(found || null);
      }
    } catch (e) {
      console.error('Error fetching active route:', e);
    }
  };

  const handleVehicleChange = async (nextVId: string) => {
    try {
      setLoading(true);
      await updateProfile({ assignedVehicleId: nextVId });
      // Fetch details of selected vehicle
      const res = await api.get(`/vehicles/${nextVId}`);
      if (res.data && res.data.success) {
        setVehicle(res.data.vehicle);
      }
      fetchActiveRoute(nextVId);
      fetchTasks();
    } catch (err) {
      console.error('Error switching vehicle:', err);
    } finally {
      setLoading(false);
    }
  };

  // Subscribe to driver's tasks & vehicle updates in real time
  useEffect(() => {
    if (!user) return;
    
    fetchTasks();
    fetchVehicle();
    fetchVehiclesList();
    fetchActiveRoute(user.assignedVehicleId || 'TRUCK-01');

    // Listen to real-time events via Socket.IO
    if (socket) {
      // Listen to new task assignments or status changes
      socket.on('NEW_TASK', (data: any) => {
        if (data.driverId === user._id) {
          fetchTasks();
          fetchActiveRoute(user.assignedVehicleId || 'TRUCK-01');
        }
      });

      socket.on('TASK_STATUS_UPDATED', (data: any) => {
        if (data.driverId === user._id) {
          fetchTasks();
          fetchActiveRoute(user.assignedVehicleId || 'TRUCK-01');
        }
      });

      socket.on('vehicleLocationUpdated', (data: any) => {
        const vehicleId = user.assignedVehicleId || 'TRUCK-01';
        if (data.vehicleId === vehicleId) {
          setVehicle((prev: any) => prev ? { 
            ...prev, 
            currentLatitude: data.currentLatitude, 
            currentLongitude: data.currentLongitude 
          } : null);
        }
      });
    }

    return () => {
      if (socket) {
        socket.off('NEW_TASK');
        socket.off('TASK_STATUS_UPDATED');
        socket.off('vehicleLocationUpdated');
      }
    };
  }, [user, socket]);

  // Handle GPS location telemetry
  useEffect(() => {
    initDriverGPS();

    const timer = setInterval(() => {
      setSecondsAgo(Math.floor((Date.now() - lastGpsUpdate) / 1000));
    }, 1000);

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      clearInterval(timer);
    };
  }, [user]);

  const initDriverGPS = () => {
    if (!navigator.geolocation) {
      setGpsStatus('UNAVAILABLE');
      return;
    }

    setGpsStatus('SEARCHING');

    // Get current position
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setDriverLat(lat);
        setDriverLng(lng);
        setLastGpsUpdate(Date.now());
        setGpsStatus('LIVE');
        sendGpsToBackend(lat, lng);
      },
      (err) => {
        console.warn('GPS initial error:', err.message);
        if (err.code === 1) setGpsStatus('DENIED');
        else setGpsStatus('UNAVAILABLE');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );

    // Watch position
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setDriverLat(lat);
        setDriverLng(lng);
        setLastGpsUpdate(Date.now());
        setGpsStatus('LIVE');
        sendGpsToBackend(lat, lng);
      },
      (err) => {
        console.warn('GPS watch error:', err.message);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
  };

  const sendGpsToBackend = async (lat: number, lng: number) => {
    const vId = user?.assignedVehicleId || vehicle?.vehicleId || 'TRUCK-01';
    try {
      await api.patch('/driver/location', {
        latitude: lat,
        longitude: lng,
        vehicleId: vId
      });
    } catch (e) {
      console.warn('Failed to transmit driver GPS telemetry:', e);
    }
  };

  // Driver action transitions: ASSIGNED -> ACCEPTED -> EN_ROUTE -> ARRIVED -> COMPLETED
  const handleTaskStatusTransition = async (nextStatus: string) => {
    if (!activeTask) return;
    setLoading(true);
    setActionSuccess(null);
    
    try {
      const res = await api.patch(`/driver/tasks/${activeTask.taskId}/status`, { status: nextStatus });
      
      if (res.data && res.data.success) {
        setActiveTask(res.data.task);
        await fetchVehicle(); // Refresh vehicle load metrics

        if (nextStatus === 'ACCEPTED') {
          setActionSuccess('You have ACCEPTED the collection task.');
        } else if (nextStatus === 'EN_ROUTE') {
          setActionSuccess('Task started! En route to cleanup site.');
        } else if (nextStatus === 'ARRIVED') {
          setActionSuccess('Arrived at cleanup site. Keep GPS active.');
        } else if (nextStatus === 'COMPLETED') {
          setActionSuccess('Cleanup completed! Report has been resolved.');
          setActiveTask(null);
        }
      }

      setTimeout(() => setActionSuccess(null), 4000);
    } catch (e: any) {
      console.error('Task transition error:', e);
      alert('Failed to update task status. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const calculateDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371.0;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c * 10) / 10;
  };

  const distToNextKm = activeTask 
    ? calculateDistanceKm(driverLat, driverLng, activeTask.latitude, activeTask.longitude) 
    : 0;
  
  const etaMins = Math.max(1, Math.round((distToNextKm / 30) * 60));

  const currentLoad = vehicle?.currentLoadKg || 0;
  const capacity = vehicle?.capacityKg || 2000;
  const loadPercent = Math.min(100, Math.round((currentLoad / capacity) * 100));

  const renderActionButton = () => {
    if (!activeTask) return null;

    switch (activeTask.status) {
      case 'ASSIGNED':
        return (
          <button
            onClick={() => handleTaskStatusTransition('ACCEPTED')}
            disabled={loading}
            className="w-full py-5 rounded-2xl font-black text-lg text-slate-950 bg-yellow-400 hover:bg-yellow-300 transition-all active:scale-95 shadow-xl flex items-center justify-center gap-3 border border-yellow-500/50"
          >
            <CheckCircle2 className="w-6 h-6 stroke-[3]" />
            <span>ACCEPT TASK</span>
          </button>
        );
      case 'ACCEPTED':
        return (
          <button
            onClick={() => handleTaskStatusTransition('EN_ROUTE')}
            disabled={loading}
            className="w-full py-5 rounded-2xl font-black text-lg text-slate-950 bg-cyan-400 hover:bg-cyan-350 transition-all active:scale-95 shadow-xl flex items-center justify-center gap-3 border border-cyan-500/50"
          >
            <Play className="w-6 h-6 fill-current animate-pulse" />
            <span>START TASK</span>
          </button>
        );
      case 'EN_ROUTE':
        return (
          <button
            onClick={() => handleTaskStatusTransition('ARRIVED')}
            disabled={loading}
            className="w-full py-5 rounded-2xl font-black text-lg text-slate-950 bg-amber-400 hover:bg-amber-350 transition-all active:scale-95 shadow-xl flex items-center justify-center gap-3 border border-amber-500/50"
          >
            <MapPin className="w-6 h-6 fill-current animate-bounce" />
            <span>ARRIVED AT SPOT</span>
          </button>
        );
      case 'ARRIVED':
        return (
          <button
            onClick={() => handleTaskStatusTransition('COMPLETED')}
            disabled={loading}
            className="w-full py-5 rounded-2xl font-black text-lg text-slate-950 bg-gradient-to-r from-emerald-400 to-teal-400 hover:opacity-95 transition-all active:scale-95 shadow-xl flex items-center justify-center gap-3 border border-emerald-500/50 animate-pulse"
          >
            <Check className="w-6 h-6 stroke-[3]" />
            <span>COLLECTION COMPLETE</span>
          </button>
        );
      default:
        return null;
    }
  };

  const mapReports = activeTask ? [{
    reportId: activeTask.reportId,
    latitude: activeTask.latitude,
    longitude: activeTask.longitude,
    category: activeTask.wasteCategory,
    severity: activeTask.priority,
    status: activeTask.status,
    address: activeTask.address,
    description: 'Collection Target'
  } as any] : [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      
      {/* 1. TOP DRIVER CONSOLE HEADER */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-2xl">
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 flex items-center justify-center shadow-lg shadow-cyan-500/10">
            <Truck className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-[10px] font-extrabold text-cyan-400 tracking-wider uppercase block">
              DRIVER NAVIGATION CONSOLE
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white font-heading">
              Driver: {user?.name || 'Municipal Driver'}
            </h1>
            <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-slate-400">
              <div className="flex items-center gap-1.5">
                <span>Vehicle:</span>
                <select
                  value={user?.assignedVehicleId || ''}
                  onChange={(e) => handleVehicleChange(e.target.value)}
                  className="bg-slate-950 border border-slate-800 text-[11px] text-emerald-400 font-bold rounded-lg px-2 py-0.5 focus:outline-none focus:border-emerald-500 transition-colors cursor-pointer"
                >
                  <option value="" disabled>Not Selected</option>
                  {vehiclesList.map((v: any) => (
                    <option key={v.vehicleId} value={v.vehicleId}>
                      {v.vehicleId} ({v.registrationNumber})
                    </option>
                  ))}
                </select>
              </div>
              <span>&bull;</span>
              <span>Status: <strong className="text-cyan-400">{activeTask ? activeTask.status : 'WAITING'}</strong></span>
            </div>
          </div>
        </div>

        {/* GPS Telemetry Transmitter Badge */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs">
            <Radio className={`w-3.5 h-3.5 ${gpsStatus === 'LIVE' ? 'text-emerald-400 animate-pulse' : 'text-amber-400'}`} />
            <div className="text-left">
              <span className={`font-black text-[10px] block ${gpsStatus === 'LIVE' ? 'text-emerald-400' : 'text-amber-400'}`}>
                {gpsStatus === 'LIVE' ? '● LIVE TRANSMITTER ACTIVE' : gpsStatus === 'DENIED' ? 'GPS DISCONNECTED' : 'GPS SEARCHING'}
              </span>
              <span className="text-[9px] text-slate-500 block">
                {gpsStatus === 'LIVE' ? `Transmitting telemetry ${secondsAgo}s ago` : 'GPS permission required'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Action Notification Alert */}
      {actionSuccess && (
        <div className="p-4 bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 rounded-2xl text-xs font-bold flex items-center gap-2.5 shadow-lg animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* 2. MAIN ACTIVE TASK INTERFACE */}
      {activeTask ? (
        <div className="space-y-6">
          <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border-2 border-cyan-500/50 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-6 relative overflow-hidden">
            
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2 text-xs font-black text-cyan-400">
                <MapPin className="w-4 h-4 text-rose-400 animate-bounce" />
                <span>NEXT TASK ASSIGNED</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-amber-400 bg-amber-500/10 px-3 py-1 rounded-xl border border-amber-500/30">
                  {activeTask.wasteCategory} WASTE
                </span>
                <span className="text-xs font-black text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-xl border border-emerald-500/30">
                  PRIORITY: {activeTask.priority}
                </span>
              </div>
            </div>

            {/* Address & Metrics */}
            <div className="space-y-3">
              <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight font-heading">
                {activeTask.address}
              </h2>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Distance to Stop</span>
                  <span className="text-base font-black text-white">{distToNextKm} km</span>
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Est. Arrival Time</span>
                  <span className="text-base font-black text-cyan-400">{etaMins} mins</span>
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Report Reference</span>
                  {activeTask.reportIds && activeTask.reportIds.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => setViewReportsOpen(!viewReportsOpen)}
                      className="text-xs font-black text-emerald-400 underline hover:text-emerald-300 block text-left mt-1"
                    >
                      {activeTask.reportIds.length} complaints {viewReportsOpen ? '▲' : '▼'}
                    </button>
                  ) : (
                    <span className="text-base font-mono font-black text-emerald-400 mt-1 block">#{activeTask.reportId}</span>
                  )}
                </div>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Truck Load Space</span>
                  <span className="text-base font-black text-amber-400">{capacity - currentLoad} kg free</span>
                </div>
              </div>
            </div>

            {/* Collapsible panel showing linked complaints */}
            {viewReportsOpen && activeTask.reportIds && activeTask.reportIds.length > 1 && (
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-850 space-y-2 text-xs">
                <div className="font-bold text-slate-400 border-b border-slate-800 pb-1">
                  Complaints to resolve at this stop:
                </div>
                <div className="space-y-1.5 max-h-32 overflow-y-auto font-mono text-[11px]">
                  {activeTask.reportIds.map((rid: string) => (
                    <div key={rid} className="text-emerald-400 font-bold flex items-center gap-1.5">
                      <span>&bull;</span>
                      <span>#{rid}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* HIGH-CONTRAST BIG BUTTON */}
            <div className="pt-4">
              {renderActionButton()}
            </div>

            {/* Google Maps External Navigation */}
            {activeTask.status !== 'ASSIGNED' && (
              <div className="pt-2 flex justify-end">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${activeTask.latitude},${activeTask.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 font-bold underline"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Navigate in Google Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>

          {/* DEDICATED TASK ROUTE MAP */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-extrabold text-sm text-white font-heading">
                  Navigation Route Map
                </h3>
                <p className="text-[11px] text-slate-400">Centered on your truck and the next collection stop</p>
              </div>
            </div>

            <div className="h-[360px] rounded-2xl overflow-hidden border border-slate-800 relative">
              <EcoMap
                reports={mapReports}
                center={[driverLat, driverLng]}
                zoom={14}
                selectedLocation={[activeTask.latitude, activeTask.longitude]}
                routes={activeRoute ? [activeRoute] : []}
                vehicles={vehicle ? [
                  {
                    ...vehicle,
                    currentLatitude: driverLat,
                    currentLongitude: driverLng
                  }
                ] : []}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
              <span>Your GPS Position: <code className="text-cyan-400">{driverLat.toFixed(4)}, {driverLng.toFixed(4)}</code></span>
              <span>📍 Vehicle ID: {vehicle?.vehicleId || 'TRUCK-01'}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-12 text-center space-y-4 shadow-2xl max-w-xl mx-auto">
          <div className="w-16 h-16 rounded-full bg-slate-950 border border-slate-800 text-slate-500 flex items-center justify-center mx-auto">
            <Truck className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-bold text-white font-heading">No Active Assigned Tasks</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              You are currently off-duty or waiting for the Command Center dispatcher to allocate collection routes to your vehicle.
            </p>
          </div>
        </div>
      )}

      {/* 3. TRUCK SPACE CAPACITIES */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 shadow-lg space-y-4">
        <h3 className="font-extrabold text-sm text-white font-heading flex items-center gap-2">
          <Weight className="w-4 h-4 text-cyan-400" />
          <span>Vehicle Load Status</span>
        </h3>
        
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-slate-400">Current Load: {currentLoad} kg</span>
            <span className="text-cyan-400">{loadPercent}% capacity</span>
            <span className="text-slate-400">Max Capacity: {capacity} kg</span>
          </div>

          <div className="w-full h-3 rounded-full bg-slate-950 border border-slate-850 overflow-hidden">
            <div 
              style={{ width: `${loadPercent}%` }} 
              className={`h-full rounded-full transition-all duration-505 ${
                loadPercent > 85 ? 'bg-gradient-to-r from-rose-500 to-red-500' :
                loadPercent > 60 ? 'bg-gradient-to-r from-amber-500 to-yellow-500' :
                'bg-gradient-to-r from-emerald-500 to-cyan-500'
              }`}
            />
          </div>
        </div>
      </div>

    </div>
  );
};
