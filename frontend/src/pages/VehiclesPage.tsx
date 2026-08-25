import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Vehicle } from '../types/types';
import { Truck, Plus, CheckCircle, AlertTriangle, ShieldCheck, UserCheck } from 'lucide-react';

export const VehiclesPage: React.FC = () => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  
  // Selection
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [selectedDriverId, setSelectedDriverId] = useState<string>('');
  const [assigning, setAssigning] = useState(false);

  // Form State
  const [vId, setVId] = useState('');
  const [regNum, setRegNum] = useState('');
  const [vType, setVType] = useState('COMPACTOR');
  const [capacity, setCapacity] = useState(3500);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [vehRes, drvRes] = await Promise.all([
        api.get('/vehicles'),
        api.get('/auth/drivers')
      ]);
      if (vehRes.data.vehicles) setVehicles(vehRes.data.vehicles);
      if (drvRes.data.drivers) setDrivers(drvRes.data.drivers);
    } catch (e) {
      console.warn('Vehicles/Drivers fetch error:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vId || !regNum) {
      alert('Please fill out Vehicle ID and Registration Number');
      return;
    }
    try {
      await api.post('/vehicles', {
        vehicleId: vId,
        registrationNumber: regNum,
        vehicleType: vType,
        capacityKg: Number(capacity)
      });
      setShowAddModal(false);
      setVId('');
      setRegNum('');
      fetchData();
    } catch (e: any) {
      alert(e.response?.data?.message || 'Failed to add vehicle');
    }
  };

  const handleOpenAssignModal = (vehicle: Vehicle) => {
    setSelectedVehicle(vehicle);
    setSelectedDriverId(vehicle.driverId || '');
    setShowAssignModal(true);
  };

  const handleAssignDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicle) return;

    const currentDriverName = selectedVehicle.driverName || 'No Driver Assigned';
    const newDriverObj = drivers.find(d => d._id === selectedDriverId);
    const newDriverName = newDriverObj ? newDriverObj.name : 'No Driver Assigned';

    // If changing drivers, prompt for confirmation
    if (selectedVehicle.driverId && selectedVehicle.driverId !== selectedDriverId) {
      const confirmReassign = window.confirm(
        `Are you sure you want to reassign this vehicle from ${currentDriverName} to ${newDriverName}?`
      );
      if (!confirmReassign) return;
    }

    setAssigning(true);
    try {
      await api.put(`/vehicles/${selectedVehicle.vehicleId}/driver`, {
        driverId: selectedDriverId || null
      });
      setShowAssignModal(false);
      setSelectedVehicle(null);
      setSelectedDriverId('');
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to assign driver');
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 lg:p-8 space-y-8 max-w-7xl mx-auto">
      
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="text-3xl font-extrabold text-white flex items-center gap-2">
            Collection Fleet Management <Truck className="w-6 h-6 text-emerald-400" />
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Manage municipal waste trucks, driver assignments, vehicle load capacity, and status.
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20 transition-all"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>Add Collection Vehicle</span>
        </button>
      </div>

      {/* Fleet Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {vehicles.map((v) => (
          <div key={v.vehicleId} className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center space-x-2">
                  <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 text-emerald-400 flex items-center justify-center">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-white text-base">{v.vehicleId}</h3>
                    <span className="text-[10px] text-slate-400 font-mono">{v.registrationNumber}</span>
                  </div>
                </div>

                <span className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                  v.status === 'COLLECTING' ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30' :
                  v.status === 'MAINTENANCE' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                  'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                }`}>
                  {v.status}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Driver Assigned:</span>
                  <span className="font-semibold text-slate-200">{v.driverName || 'No Driver Assigned'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Type:</span>
                  <span className="font-semibold text-slate-200">{v.vehicleType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Fuel Level:</span>
                  <span className="font-semibold text-emerald-400">{v.fuelLevel || 85}%</span>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-medium mb-1">
                    <span className="text-slate-400">Load Capacity</span>
                    <span className="text-white font-bold">{v.currentLoadKg} / {v.capacityKg} kg</span>
                  </div>
                  <div className="w-full bg-slate-950 h-2.5 rounded-full overflow-hidden border border-slate-800">
                    <div 
                      className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full transition-all" 
                      style={{ width: `${Math.min(100, (v.currentLoadKg / v.capacityKg) * 100)}%` }} 
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Assignment Action Button */}
            <div className="pt-3 border-t border-slate-800/60 flex items-center justify-between">
              {v.driverId ? (
                <button
                  onClick={() => handleOpenAssignModal(v)}
                  className="w-full py-2.5 rounded-xl text-[11px] font-bold text-center border border-slate-800 hover:border-slate-750 bg-slate-850 hover:bg-slate-800 text-slate-200 hover:text-white transition-colors"
                >
                  Reassign Driver
                </button>
              ) : (
                <button
                  onClick={() => handleOpenAssignModal(v)}
                  className="w-full py-2.5 rounded-xl text-[11px] font-black text-center bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors shadow-md shadow-emerald-500/10"
                >
                  Assign Driver
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Modal for adding vehicle */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <h3 className="font-extrabold text-white text-lg border-b border-slate-800 pb-3">Add Collection Vehicle</h3>
            <form onSubmit={handleCreateVehicle} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Vehicle ID</label>
                <input
                  type="text"
                  placeholder="e.g. TRUCK-13"
                  value={vId}
                  onChange={(e) => setVId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-slate-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Registration Number</label>
                <input
                  type="text"
                  placeholder="e.g. GJ-01-WM-9944"
                  value={regNum}
                  onChange={(e) => setRegNum(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-slate-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Vehicle Type</label>
                <select
                  value={vType}
                  onChange={(e) => setVType(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-slate-100 focus:outline-none"
                >
                  <option value="COMPACTOR">Compactor Truck</option>
                  <option value="MINI_TRUCK">Mini Truck</option>
                  <option value="TIPPER">Tipper Truck</option>
                  <option value="OTHER">Other Type</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Capacity (kg)</label>
                <input
                  type="number"
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-slate-100 focus:outline-none"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-3 bg-emerald-500 text-slate-950 font-bold rounded-xl"
                >
                  Save Vehicle
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-3 bg-slate-800 text-slate-300 font-bold rounded-xl"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal for driver assignment */}
      {showAssignModal && selectedVehicle && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-extrabold text-white text-lg">Assign Driver to Vehicle</h3>
              <button
                onClick={() => setShowAssignModal(false)}
                className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors text-base"
              >
                &times;
              </button>
            </div>
            
            <div className="space-y-1.5 text-xs bg-slate-950 p-4 rounded-xl border border-slate-800">
              <div className="flex justify-between">
                <span className="text-slate-400">Vehicle ID:</span>
                <span className="font-bold text-white">{selectedVehicle.vehicleId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Registration:</span>
                <span className="font-bold text-white">{selectedVehicle.registrationNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Current Driver:</span>
                <span className="font-bold text-emerald-400">{selectedVehicle.driverName || 'No Driver Assigned'}</span>
              </div>
            </div>

            <form onSubmit={handleAssignDriver} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Select Driver</label>
                <select
                  value={selectedDriverId}
                  onChange={(e) => setSelectedDriverId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-slate-100 focus:outline-none cursor-pointer font-bold"
                >
                  <option value="">-- No Driver Assigned --</option>
                  {drivers.map((d) => {
                    const isAssignedElsewhere = d.assignedVehicleId && d.assignedVehicleId !== selectedVehicle.vehicleId;
                    return (
                      <option key={d._id} value={d._id}>
                        {d.name} ({d.email}) {isAssignedElsewhere ? `[Active on ${d.assignedVehicleId}]` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="py-2.5 px-4 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-750 text-slate-300 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assigning}
                  className="py-2.5 px-5 rounded-xl font-black text-xs text-slate-950 bg-gradient-to-r from-emerald-400 to-teal-400 hover:opacity-95 shadow-lg shadow-emerald-500/20 transition-all"
                >
                  {assigning ? 'Saving...' : 'Confirm Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
