import React, { useState } from 'react';
import { useSocket } from '../../contexts/SocketContext';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import { Play, Pause, Zap, AlertTriangle } from 'lucide-react';

export const SimulationControlBar: React.FC = () => {
  const { user } = useAuth();
  const { isSimulating, setIsSimulating } = useSocket();
  const [loading, setLoading] = useState(false);
  const [scenarioMessage, setScenarioMessage] = useState<string | null>(null);

  // STRICT REQUIREMENT: Only ADMIN role can see the simulation controls bar
  if (!user || user.role !== 'ADMIN') {
    return null;
  }

  const toggleSimulation = async () => {
    setLoading(true);
    try {
      if (isSimulating) {
        await api.post('/demo/stop');
        setIsSimulating(false);
      } else {
        await api.post('/demo/start');
        setIsSimulating(true);
      }
    } catch (e) {
      setIsSimulating(!isSimulating);
    } finally {
      setLoading(false);
    }
  };

  const triggerZone04Demo = async () => {
    setLoading(true);
    setScenarioMessage('Initializing Zone 04 Waste Surge Scenario...');
    try {
      await api.post('/demo/trigger-zone04');
      setScenarioMessage('Zone 04 Critical Surge Triggered! TRUCK-03 Dispatched.');
      setIsSimulating(true);
      setTimeout(() => setScenarioMessage(null), 5000);
    } catch (e: any) {
      setScenarioMessage('Scenario error: ' + (e.response?.data?.message || e.message || 'Server offline'));
      setTimeout(() => setScenarioMessage(null), 4000);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-4xl w-[92%] sm:w-auto">
      <div className="bg-slate-900/95 backdrop-blur-xl border border-amber-500/40 rounded-2xl shadow-2xl shadow-amber-500/10 p-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        
        {/* Simulation Warning Label */}
        <div className="flex items-center gap-2 text-amber-400 font-bold px-2 py-1 bg-amber-500/10 rounded-lg border border-amber-500/30">
          <AlertTriangle className="w-4 h-4 animate-bounce text-amber-400" />
          <div className="flex flex-col">
            <span className="tracking-wider uppercase text-[10px] leading-tight">ADMIN DEMO TOOLBAR</span>
            <span className="text-white text-xs font-black">SIMULATION MODE</span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 w-full sm:w-auto justify-center">
          <button
            onClick={toggleSimulation}
            disabled={loading}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-bold transition-all ${
              isSimulating
                ? 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 border border-rose-500/40'
                : 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/40'
            }`}
          >
            {isSimulating ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{isSimulating ? 'PAUSE' : 'START SIMULATION'}</span>
          </button>

          <button
            onClick={triggerZone04Demo}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-xl font-extrabold text-slate-950 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 hover:from-amber-300 hover:to-orange-300 shadow-lg shadow-amber-500/20 transition-transform active:scale-95"
          >
            <Zap className="w-4 h-4 fill-current text-slate-950" />
            <span>TRIGGER ZONE 04 SCENARIO</span>
          </button>
        </div>

        {/* Active Scenario Toast Feedback */}
        {scenarioMessage && (
          <div className="text-xs font-semibold text-emerald-400 bg-emerald-950/80 px-3 py-1.5 rounded-lg border border-emerald-500/40 animate-pulse">
            {scenarioMessage}
          </div>
        )}

      </div>
    </div>
  );
};
