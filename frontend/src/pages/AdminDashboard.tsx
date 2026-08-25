import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { EcoMap } from '../components/map/EcoMap';
import { WasteReport, Vehicle, Zone, CollectionRoute, AnalyticsOverview } from '../types/types';
import { 
  ShieldAlert, 
  Truck, 
  Flame, 
  Clock, 
  TrendingUp, 
  Sparkles, 
  Navigation, 
  CheckCircle2, 
  Zap, 
  RefreshCw,
  Cpu,
  Layers,
  Filter,
  Check,
  AlertTriangle,
  ArrowRight,
  X,
  Play,
  MapPin
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [reports, setReports] = useState<WasteReport[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [routes, setRoutes] = useState<CollectionRoute[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [triggeringScenario, setTriggeringScenario] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  
  // Filters
  const [filterSeverity, setFilterSeverity] = useState<string>('ALL');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');

  // Cluster Expansion State
  const [expandedClusters, setExpandedClusters] = useState<string[]>([]);
  const toggleClusterExpanded = (clusterId: string) => {
    setExpandedClusters(prev => 
      prev.includes(clusterId) ? prev.filter(id => id !== clusterId) : [...prev, clusterId]
    );
  };

  const getDistanceMeters = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371000; // Earth's radius in meters
    const phi1 = (lat1 * Math.PI) / 180;
    const phi2 = (lat2 * Math.PI) / 180;
    const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
    const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
      Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  };

  const getClusters = (reportsList: WasteReport[]): any[] => {
    const clustersList: any[] = [];

    for (const report of reportsList) {
      let matchedCluster: any = null;

      for (const cluster of clustersList) {
        if (report.latitude && report.longitude && cluster.latitude && cluster.longitude) {
          const dist = getDistanceMeters(report.latitude, report.longitude, cluster.latitude, cluster.longitude);
          if (dist <= 100) {
            matchedCluster = cluster;
            break;
          }
        } else {
          const normAddr1 = report.address.toLowerCase().trim();
          const normAddr2 = cluster.location.toLowerCase().trim();
          if (normAddr1 === normAddr2) {
            matchedCluster = cluster;
            break;
          }
        }
      }

      if (matchedCluster) {
        matchedCluster.reports.push(report);
        matchedCluster.reportIds.push(report._id || report.reportId);
        matchedCluster.reportCount += 1;
        matchedCluster.estimatedWasteAmount += (report.estimatedWasteAmount || 0);

        if (!matchedCluster.wasteCategories.includes(report.category)) {
          matchedCluster.wasteCategories.push(report.category);
        }

        if (report.priorityScore > matchedCluster.priority) {
          matchedCluster.priority = report.priorityScore;
        }

        const totalLat = matchedCluster.reports.reduce((sum: number, r: any) => sum + r.latitude, 0);
        const totalLng = matchedCluster.reports.reduce((sum: number, r: any) => sum + r.longitude, 0);
        matchedCluster.latitude = totalLat / matchedCluster.reportCount;
        matchedCluster.longitude = totalLng / matchedCluster.reportCount;

        if (report.status === 'IN_PROGRESS' || matchedCluster.status === 'IN_PROGRESS') {
          matchedCluster.status = 'IN_PROGRESS';
        } else if (report.status === 'ASSIGNED' || matchedCluster.status === 'ASSIGNED') {
          matchedCluster.status = 'ASSIGNED';
        } else if (report.status === 'VERIFIED' || matchedCluster.status === 'VERIFIED') {
          matchedCluster.status = 'VERIFIED';
        }
      } else {
        clustersList.push({
          clusterId: `CL-${(report._id || report.reportId).substring(18, 24).toUpperCase() || 'STOP'}`,
          location: report.address,
          latitude: report.latitude,
          longitude: report.longitude,
          reportCount: 1,
          priority: report.priorityScore || 50,
          estimatedWasteAmount: report.estimatedWasteAmount || 50,
          wasteCategories: [report.category],
          reportIds: [report._id || report.reportId],
          reports: [report],
          assignedVehicleId: report.assignedVehicleId,
          assignedDriverId: report.assignedDriverId,
          status: report.status || 'PENDING'
        });
      }
    }

    return clustersList;
  };

  // Vehicle Dispatch Modal State
  const [selectedClusterForDispatch, setSelectedClusterForDispatch] = useState<any | null>(null);
  const [recommendationData, setRecommendationData] = useState<any>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [selectedDriverId, setSelectedDriverId] = useState<string>('');
  const [inlineDriverId, setInlineDriverId] = useState<string>('');
  const [assigningDriver, setAssigningDriver] = useState<boolean>(false);
  const [dispatching, setDispatching] = useState(false);
  const [dispatchSuccess, setDispatchSuccess] = useState<string | null>(null);

  useEffect(() => {
    loadDashboardData();
    const interval = setInterval(loadDashboardData, 4000); // Live polling sync
    return () => clearInterval(interval);
  }, []);

  const loadDashboardData = async () => {
    try {
      const [ovRes, repRes, vehRes, zoneRes, rtRes, drvRes] = await Promise.all([
        api.get('/analytics/overview'),
        api.get('/reports'),
        api.get('/vehicles'),
        api.get('/hotspots'),
        api.get('/routes'),
        api.get('/auth/drivers')
      ]);

      if (ovRes.data.overview) setOverview(ovRes.data.overview);
      if (repRes.data.reports) setReports(repRes.data.reports);
      if (vehRes.data.vehicles) setVehicles(vehRes.data.vehicles);
      if (zoneRes.data.zones) setZones(zoneRes.data.zones);
      if (rtRes.data.routes) setRoutes(rtRes.data.routes);
      if (drvRes.data.drivers) setDrivers(drvRes.data.drivers);
    } catch (e) {
      console.warn('Dashboard sync warning:', e);
    }
  };

  const handleRunORToolsOptimization = async () => {
    setOptimizing(true);
    setAiMessage('Running Google OR-Tools VRP Optimizer Engine...');
    try {
      const res = await api.post('/routes/optimize', {
        depotLat: 23.0225,
        depotLng: 72.5714
      });

      const metrics = res.data.optimizationMetrics;
      setAiMessage(`Optimization Complete! Distance reduced by ${metrics?.distanceSavedPercent}% (${metrics?.isFallback ? 'Prototype Mode' : 'Google OR-Tools Engine'}).`);
      loadDashboardData();
      setTimeout(() => setAiMessage(null), 6000);
    } catch (err: any) {
      setAiMessage('Optimization Notice: ' + (err.response?.data?.message || 'Error executing optimization'));
      setTimeout(() => setAiMessage(null), 5000);
    } finally {
      setOptimizing(false);
    }
  };

  const handleTriggerScenario = async () => {
    setTriggeringScenario(true);
    setAiMessage('Triggering Zone 04 Waste Surge Scenario...');
    try {
      const res = await api.post('/demo/scenario/zone04');
      setAiMessage('Zone 04 Critical Surge Scenario Initialized! Dispatched TRUCK-03 with optimized route.');
      loadDashboardData();
      setTimeout(() => setAiMessage(null), 7000);
    } catch (err: any) {
      setAiMessage('Scenario Error: ' + (err.response?.data?.message || 'Failed to trigger demo'));
    } finally {
      setTriggeringScenario(false);
    }
  };

  // Open Recommendation Modal for a Report or Cluster Stop
  const handleOpenDispatchModal = async (clusterOrReport: any) => {
    const cluster = clusterOrReport.reportIds 
      ? clusterOrReport 
      : {
          clusterId: `CL-${(clusterOrReport._id || clusterOrReport.reportId).substring(18, 24).toUpperCase()}`,
          location: clusterOrReport.address,
          latitude: clusterOrReport.latitude,
          longitude: clusterOrReport.longitude,
          reportCount: 1,
          priority: clusterOrReport.priorityScore || 50,
          estimatedWasteAmount: clusterOrReport.estimatedWasteAmount || 50,
          wasteCategories: [clusterOrReport.category],
          reportIds: [clusterOrReport._id || clusterOrReport.reportId],
          reports: [clusterOrReport],
          assignedVehicleId: clusterOrReport.assignedVehicleId,
          assignedDriverId: clusterOrReport.assignedDriverId,
          status: clusterOrReport.status || 'PENDING'
        };

    setSelectedClusterForDispatch(cluster);
    setRecommendationData(null);
    setSelectedVehicleId('');
    setSelectedDriverId('');
    setInlineDriverId('');
    setDispatchSuccess(null);

    try {
      const res = await api.post('/vehicles/recommend', { reportIds: cluster.reportIds });
      if (res.data.success) {
        setRecommendationData(res.data);
        let defaultVehicleId = '';
        if (res.data.recommendation) {
          defaultVehicleId = res.data.recommendation.vehicleId;
        } else if (res.data.candidates && res.data.candidates.length > 0) {
          defaultVehicleId = res.data.candidates[0].vehicleId;
        }
        setSelectedVehicleId(defaultVehicleId);

        if (defaultVehicleId) {
          const candidate = res.data.candidates.find((c: any) => c.vehicleId === defaultVehicleId);
          if (candidate && candidate.driverId) {
            setSelectedDriverId(candidate.driverId);
          } else {
            setSelectedDriverId('');
          }
        }
      }
    } catch (e: any) {
      console.warn('Recommendation fetch failed:', e);
    }
  };

  const handleVehicleSelect = (vehicleId: string, candidatesList: any[]) => {
    setSelectedVehicleId(vehicleId);
    
    // Find the candidate
    const candidate = candidatesList.find(c => c.vehicleId === vehicleId);
    if (candidate && candidate.driverId) {
      setSelectedDriverId(candidate.driverId);
    } else {
      setSelectedDriverId('');
    }
  };

  const handleInlineAssignDriver = async () => {
    if (!selectedVehicleId || !inlineDriverId) return;
    setAssigningDriver(true);
    try {
      await api.put(`/vehicles/${selectedVehicleId}/driver`, {
        driverId: inlineDriverId
      });
      // Refresh dashboard datasets
      loadDashboardData();
      
      // Refresh candidates list in modal
      if (selectedClusterForDispatch) {
        const res = await api.post('/vehicles/recommend', { reportIds: selectedClusterForDispatch.reportIds });
        if (res.data.success) {
          setRecommendationData(res.data);
          const updatedCandidate = res.data.candidates.find((c: any) => c.vehicleId === selectedVehicleId);
          if (updatedCandidate && updatedCandidate.driverId) {
            setSelectedDriverId(updatedCandidate.driverId);
          }
        }
      }
      setInlineDriverId('');
    } catch (e: any) {
      alert(e.response?.data?.message || 'Failed to assign driver');
    } finally {
      setAssigningDriver(false);
    }
  };

  // Confirm Dispatch of Vehicle to Stop Stop
  const handleConfirmDispatch = async () => {
    if (!selectedClusterForDispatch || !selectedVehicleId || !selectedDriverId) return;
    setDispatching(true);

    try {
      await api.post('/reports/dispatch-cluster', {
        reportIds: selectedClusterForDispatch.reportIds,
        assignedVehicleId: selectedVehicleId
      });

      setDispatchSuccess(`Collection stop #${selectedClusterForDispatch.clusterId} dispatched successfully!`);
      loadDashboardData();
      setTimeout(() => {
        setSelectedClusterForDispatch(null);
        setDispatchSuccess(null);
      }, 1500);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to dispatch collection stop');
    } finally {
      setDispatching(false);
    }
  };

  // Filtered reports list
  const filteredReports = reports.filter(r => {
    if (filterSeverity !== 'ALL' && r.severity !== filterSeverity) return false;
    if (filterCategory !== 'ALL' && r.category !== filterCategory) return false;
    if (filterStatus !== 'ALL' && r.status !== filterStatus) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30 mb-2">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>MUNICIPAL COMMAND CENTER</span>
          </div>
          <h1 className="text-3xl font-extrabold text-white flex items-center gap-2 font-heading">
            EcoRoute Operations & Fleet Command
          </h1>
          <p className="text-slate-400 text-sm mt-0.5">
            Real-Time Operations Map, 24h Hotspot Intelligence, Feasible Vehicle Dispatch & Google OR-Tools VRP Optimization.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleTriggerScenario}
            disabled={triggeringScenario}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 shadow-lg shadow-rose-500/10 transition-all"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{triggeringScenario ? 'Triggering...' : '1-Click Zone 04 Surge Demo'}</span>
          </button>

          <button
            onClick={handleRunORToolsOptimization}
            disabled={optimizing}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-black text-xs text-slate-950 bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 hover:opacity-95 shadow-xl shadow-emerald-500/20 transition-transform active:scale-95"
          >
            <Zap className="w-4 h-4 fill-current text-slate-950" />
            <span>{optimizing ? 'OPTIMIZING VRP ROUTES...' : 'RUN OR-TOOLS ROUTE OPTIMIZER'}</span>
          </button>
        </div>
      </div>

      {/* AI Alert Banner */}
      {aiMessage && (
        <div className="p-4 bg-cyan-500/10 border border-cyan-500/40 text-cyan-300 rounded-2xl text-xs font-bold flex items-center justify-between shadow-lg animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-5 h-5 text-cyan-400 shrink-0" />
            <span>{aiMessage}</span>
          </div>
          <button onClick={() => setAiMessage(null)} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-1 shadow-lg">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Reports</div>
          <div className="text-2xl font-black text-white font-heading">{overview?.totalReports || reports.length}</div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-1 shadow-lg">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Pending Triage</div>
          <div className="text-2xl font-black text-amber-400 font-heading">{overview?.pendingReports || 0}</div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-1 shadow-lg">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Active Fleet</div>
          <div className="text-2xl font-black text-emerald-400 font-heading">{overview?.activeVehicles || vehicles.length}</div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-1 shadow-lg">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Predicted Hotspots</div>
          <div className="text-2xl font-black text-rose-400 font-heading">{overview?.predictedHotspots || 0}</div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-1 shadow-lg">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Distance Saved</div>
          <div className="text-2xl font-black text-teal-400 font-heading">{overview?.distanceSavedKm || 0} km</div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-1 shadow-lg">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">VRP Efficiency</div>
          <div className="text-2xl font-black text-cyan-400 font-heading">+{overview?.routeEfficiencyPercent || 0}%</div>
        </div>
      </div>

      {/* Main Operations Area: Map (8 cols) + AI Side Panel (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Central Map (8 cols) */}
        <div className="lg:col-span-8 bg-slate-900/90 border border-slate-800 rounded-3xl p-2 h-[560px] shadow-2xl relative">
          <EcoMap
            reports={filteredReports}
            vehicles={vehicles}
            zones={zones}
            routes={routes}
            zoom={12}
            onAssignVehicleClick={(rep) => handleOpenDispatchModal(rep)}
          />

          {/* Map Overlay Filter Bar */}
          <div className="absolute top-4 left-4 z-20 bg-slate-900/95 backdrop-blur-md p-2 rounded-2xl border border-slate-700 flex flex-wrap items-center gap-2 text-xs shadow-xl">
            <div className="flex items-center gap-1.5 px-2 text-slate-400 font-bold">
              <Filter className="w-3.5 h-3.5 text-emerald-400" />
              <span>Filter:</span>
            </div>

            <select
              value={filterSeverity}
              onChange={(e) => setFilterSeverity(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-slate-200 text-xs font-bold focus:outline-none"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-slate-200 text-xs font-bold focus:outline-none"
            >
              <option value="ALL">All Categories</option>
              <option value="PLASTIC">Plastic</option>
              <option value="HOUSEHOLD">Household</option>
              <option value="ORGANIC">Organic</option>
              <option value="CONSTRUCTION">Construction</option>
              <option value="E_WASTE">E-Waste</option>
              <option value="MEDICAL">Medical</option>
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-slate-200 text-xs font-bold focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="ASSIGNED">Assigned</option>
              <option value="RESOLVED">Resolved</option>
            </select>
          </div>
        </div>

        {/* Live Operations & AI Reasoning Side Panel (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Tri-Agent AI Insights Card */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-extrabold text-sm text-white flex items-center gap-2 font-heading">
                <Cpu className="w-4 h-4 text-emerald-400" />
                <span>Tri-Agent Autonomous AI Engine</span>
              </h3>
              <span className="text-[10px] font-black text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                ACTIVE
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-black text-emerald-400">Agent 1 — Waste Classifier</span>
                  <span className="text-slate-500 text-[10px]">Triage</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  Real-time image & text scoring categorizes waste complaints and calculates a 0–100 priority score based on public health risk.
                </p>
              </div>

              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-black text-amber-400">Agent 2 — Hotspot Predictor</span>
                  <span className="text-slate-500 text-[10px]">Random Forest</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  Navrangpura (Zone 04) & SG Highway forecasted with high waste surge probability. Early truck dispatch recommended.
                </p>
              </div>

              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800/80 space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-black text-cyan-400">Agent 3 — Vehicle Recommender</span>
                  <span className="text-slate-500 text-[10px]">VRP Allocation</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  Evaluates truck load, capacity constraints, and distance to suggest optimal feasible truck dispatch.
                </p>
              </div>
            </div>
          </div>

          {/* Active Fleet Status List */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="font-extrabold text-sm text-white flex items-center gap-2 font-heading">
                <Truck className="w-4 h-4 text-emerald-400" />
                <span>Municipal Fleet Telemetry ({vehicles.length})</span>
              </h3>
            </div>

            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1 text-xs">
              {vehicles.map((v) => {
                const loadPercent = Math.min(100, Math.round((v.currentLoadKg / v.capacityKg) * 100));
                return (
                  <div key={v.vehicleId} className="bg-slate-950 p-3 rounded-2xl border border-slate-800/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-extrabold text-white block">{v.vehicleId} ({v.registrationNumber})</span>
                        <span className="text-[10px] text-slate-400">{v.driverName || 'Assigned Driver'}</span>
                      </div>

                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                        v.status === 'COLLECTING' ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30' :
                        v.status === 'AVAILABLE' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' :
                        'bg-slate-800 text-slate-400 border-slate-700'
                      }`}>
                        {v.status}
                      </span>
                    </div>

                    {/* Capacity load bar */}
                    <div>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                        <span>Load: {v.currentLoadKg} / {v.capacityKg} kg</span>
                        <span className="font-bold text-slate-200">{loadPercent}%</span>
                      </div>
                      <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            loadPercent >= 85 ? 'bg-rose-500' : loadPercent >= 60 ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${loadPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

      </div>

      {/* Bottom Area: Pending Waste Complaints Queue with Feasible Dispatch Action */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h3 className="font-extrabold text-lg text-white font-heading flex items-center gap-2">
              <Clock className="w-5 h-5 text-emerald-400" />
              <span>Waste Complaints Triage Queue ({filteredReports.length} Reports)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Click &quot;Recommend Vehicle&quot; on any pending complaint to run the autonomous allocation agent.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-extrabold text-[11px] uppercase tracking-wider">
                <th className="py-3 px-3">Stop ID</th>
                <th className="py-3 px-3">Categories</th>
                <th className="py-3 px-3">Highest Priority</th>
                <th className="py-3 px-3">Location Center</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Assigned Truck</th>
                <th className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium">
              {getClusters(filteredReports).map((cluster) => {
                const isExpanded = expandedClusters.includes(cluster.clusterId);
                return (
                  <React.Fragment key={cluster.clusterId}>
                    <tr className="hover:bg-slate-850/50 transition-colors">
                      <td className="py-3 px-3 font-mono font-black text-emerald-400 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleClusterExpanded(cluster.clusterId)}
                          className="text-slate-400 hover:text-white text-[10px] font-bold"
                        >
                          {isExpanded ? '▼' : '▶'}
                        </button>
                        <span>{cluster.clusterId}</span>
                        <span className="text-[10px] text-slate-500 font-normal">({cluster.reportCount})</span>
                      </td>
                      <td className="py-3 px-3 text-slate-200">{cluster.wasteCategories.join(', ')}</td>
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1 font-bold text-amber-400">
                          {cluster.priority}/100
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-300 max-w-xs truncate">{cluster.location}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                          cluster.status === 'RESOLVED' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' :
                          cluster.status === 'ASSIGNED' ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30' :
                          'bg-amber-500/20 text-amber-400 border-amber-500/30'
                        }`}>
                          {cluster.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-bold text-cyan-400">
                        {cluster.assignedVehicleId || <span className="text-slate-500 font-normal">Unassigned Stop</span>}
                      </td>
                      <td className="py-3 px-3 text-right font-bold">
                        {cluster.status === 'PENDING' || cluster.status === 'VERIFIED' ? (
                          <button
                            type="button"
                            onClick={() => handleOpenDispatchModal(cluster)}
                            className="py-1.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] transition-all shadow-md shadow-emerald-500/10"
                          >
                            Recommend Vehicle
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenDispatchModal(cluster)}
                            className="py-1.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 font-bold text-[11px] transition-all border border-slate-700"
                          >
                            Re-assign Stop
                          </button>
                        )}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-slate-950/60">
                        <td colSpan={7} className="p-4 border-l-2 border-emerald-500/60">
                          <div className="space-y-3 text-xs">
                            <div className="font-bold text-slate-400 border-b border-slate-800 pb-1 flex justify-between">
                              <span>Linked Citizen Complaints ({cluster.reports.length})</span>
                              <span>Combined Est. Load: {cluster.estimatedWasteAmount} kg</span>
                            </div>
                            <div className="space-y-3.5 max-h-48 overflow-y-auto pr-1">
                              {cluster.reports.map((r: any) => (
                                <div key={r.reportId} className="flex justify-between items-start gap-4 text-slate-300">
                                  <div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono font-black text-emerald-400">{r.reportId}</span>
                                      <span className="text-slate-400">&bull; {r.citizenName || 'Citizen'}</span>
                                      <span className="text-slate-400">&bull; {r.category}</span>
                                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                        r.severity === 'CRITICAL' ? 'bg-rose-500/20 text-rose-300' :
                                        r.severity === 'HIGH' ? 'bg-amber-500/20 text-amber-300' :
                                        'bg-slate-800 text-slate-400'
                                      }`}>{r.severity}</span>
                                    </div>
                                    <p className="text-slate-400 mt-1 italic">&quot;{r.description}&quot;</p>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <span className="text-slate-200 font-semibold block">{r.estimatedWasteAmount} kg</span>
                                    <span className="text-slate-500 text-[10px] block">{new Date(r.reportedAt).toLocaleTimeString()}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Vehicle Recommendation & Dispatch Modal */}
      {selectedClusterForDispatch && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-2xl space-y-5 relative">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <span className="text-[10px] font-extrabold text-emerald-400 uppercase tracking-wider block">
                  Intelligent Dispatch Engine
                </span>
                <h3 className="text-xl font-extrabold text-white font-heading">
                  Assign Stop Stop #{selectedClusterForDispatch.clusterId}
                </h3>
              </div>
              <button
                onClick={() => setSelectedClusterForDispatch(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Stop Details summary */}
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">Cluster {selectedClusterForDispatch.clusterId} ({selectedClusterForDispatch.reportCount} Reports)</span>
                <span className="text-amber-400 font-bold">Highest Priority: {selectedClusterForDispatch.priority}/100</span>
              </div>
              <p className="text-slate-300 text-[11px]">Categories: {selectedClusterForDispatch.wasteCategories.join(', ')}</p>
              <p className="text-slate-300 font-semibold text-[11px]">Combined Load: {selectedClusterForDispatch.estimatedWasteAmount} kg</p>
              <p className="text-slate-400 text-[11px] pt-1">📍 {selectedClusterForDispatch.location}</p>
            </div>

            {/* AI Recommendation Result Box */}
            {recommendationData && recommendationData.recommendation && (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 space-y-2">
                <div className="flex items-center justify-between text-xs font-black text-emerald-400">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" /> AI RECOMMENDED VEHICLE
                  </span>
                  <span>{recommendationData.recommendation.distanceKm} km away</span>
                </div>
                <div className="flex items-center justify-between text-xs text-white">
                  <div>
                    <span className="font-extrabold text-sm block">{recommendationData.recommendation.vehicleId}</span>
                    <span className="text-[11px] text-slate-300">Driver: {recommendationData.recommendation.driverName}</span>
                  </div>
                  <span className="text-[11px] text-emerald-300 font-bold bg-emerald-500/20 px-2.5 py-1 rounded-lg">
                    {recommendationData.recommendation.remainingCapacityKg} kg capacity left
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">{recommendationData.recommendation.reason}</p>
              </div>
            )}

            {/* Vehicle Selection List / Override */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-300">
                Select Vehicle (Accept Recommendation or Override):
              </label>
              
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {recommendationData?.candidates?.map((c: any) => {
                  const isSelected = selectedVehicleId === c.vehicleId;
                  return (
                    <div
                      key={c.vehicleId}
                      onClick={() => handleVehicleSelect(c.vehicleId, recommendationData?.candidates || [])}
                      className={`p-3 rounded-xl border flex items-center justify-between text-xs cursor-pointer transition-all ${
                        isSelected 
                          ? 'bg-emerald-500/15 border-emerald-500 text-white shadow-md shadow-emerald-500/10' 
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold">{c.vehicleId} ({c.registrationNumber})</span>
                          {c.isFeasible ? (
                            <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded">Feasible</span>
                          ) : (
                            <span className="text-[10px] text-rose-400 font-bold bg-rose-500/10 px-1.5 py-0.5 rounded">Low Capacity</span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          {c.driverName} &bull; {c.distanceKm} km away &bull; {c.remainingCapacityKg} kg free
                        </span>
                      </div>

                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        isSelected ? 'bg-emerald-500 border-emerald-500 text-slate-950' : 'border-slate-700'
                      }`}>
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Vehicle-first Driver Assignment Display */}
            {selectedVehicleId ? (
              selectedDriverId ? (
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Selected Vehicle:</span>
                    <span className="font-bold text-white">{selectedVehicleId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Assigned Driver:</span>
                    <span className="font-bold text-emerald-400">
                      {drivers.find(d => d._id === selectedDriverId)?.name || 'Rajesh Kumar'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="bg-rose-500/10 border border-rose-500/30 p-4 rounded-2xl space-y-3">
                  <p className="text-[11px] text-rose-300 font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                    <span>Vehicle cannot be dispatched. Please assign a driver to this vehicle first.</span>
                  </p>
                  
                  <div className="flex items-center gap-2">
                    <select
                      value={inlineDriverId}
                      onChange={(e) => setInlineDriverId(e.target.value)}
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 text-[11px] font-bold focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="">Select Driver to Assign...</option>
                      {drivers.map((d: any) => {
                        const isAssigned = d.assignedVehicleId;
                        return (
                          <option key={d._id} value={d._id}>
                            {d.name} ({d.email}) {isAssigned ? `[Active on ${d.assignedVehicleId}]` : '[Available]'}
                          </option>
                        );
                      })}
                    </select>
                    
                    <button
                      type="button"
                      onClick={handleInlineAssignDriver}
                      disabled={!inlineDriverId || assigningDriver}
                      className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 rounded-xl text-[11px] font-black transition-all"
                    >
                      {assigningDriver ? 'Assigning...' : 'Assign Driver'}
                    </button>
                  </div>
                </div>
              )
            ) : (
              <p className="text-xs text-slate-400 italic">Please select a vehicle candidate above to proceed.</p>
            )}

            {/* Success message */}
            {dispatchSuccess && (
              <div className="p-3 bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 rounded-xl text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{dispatchSuccess}</span>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSelectedClusterForDispatch(null)}
                className="py-2.5 px-4 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-750 text-slate-300 transition-colors"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmDispatch}
                disabled={dispatching || !selectedVehicleId || !selectedDriverId}
                className="py-2.5 px-5 rounded-xl font-black text-xs text-slate-950 bg-gradient-to-r from-emerald-400 to-teal-400 hover:opacity-95 shadow-lg shadow-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
              >
                {dispatching ? 'Dispatching...' : `Confirm Dispatch to ${selectedVehicleId}`}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
