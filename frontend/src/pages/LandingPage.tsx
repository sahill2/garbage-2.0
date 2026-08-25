import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Recycle, 
  MapPin, 
  Cpu, 
  Navigation, 
  ShieldCheck, 
  Activity, 
  BarChart3, 
  CheckCircle,
  ArrowRight,
  Sparkles,
  Zap,
  TrendingDown,
  Clock
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-emerald-500 selection:text-white">
      
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-24 pb-20 px-4 sm:px-6 lg:px-8 border-b border-slate-800/80 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
        
        {/* Glow Effects */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-emerald-500/10 rounded-full blur-[140px] pointer-events-none" />
        <div className="absolute top-1/3 right-10 w-[400px] h-[400px] bg-teal-500/10 rounded-full blur-[120px] pointer-events-none" />

        <div className="max-w-6xl mx-auto text-center relative z-10 space-y-8">
          
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 shadow-lg shadow-emerald-500/10 animate-fade-in">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <span>SMART MUNICIPAL OPERATIONS & CITIZEN REPORTING PLATFORM</span>
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white leading-[1.1]">
            Smarter Waste Management. <br />
            <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">
              Cleaner Cities.
            </span>
          </h1>

          <p className="max-w-3xl mx-auto text-lg sm:text-xl text-slate-300 font-normal leading-relaxed">
            EcoRoute AI empowers citizens to report waste issues seamlessly, leverages Random Forest ML for hotspot prediction, optimizes collection routes with Google OR-Tools, and tracks municipal vehicles in real time.
          </p>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link
              to="/citizen"
              className="w-full sm:w-auto px-8 py-4 rounded-xl font-extrabold text-slate-950 bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 shadow-xl shadow-emerald-500/20 flex items-center justify-center gap-2 text-base transition-all transform hover:-translate-y-0.5"
            >
              <MapPin className="w-5 h-5 stroke-[2.5]" />
              <span>Report Waste Complaint</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              to="/admin"
              className="w-full sm:w-auto px-8 py-4 rounded-xl font-bold text-white bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-emerald-500/50 shadow-xl flex items-center justify-center gap-2 text-base transition-all"
            >
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <span>Municipal Command Center</span>
            </Link>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto pt-12 border-t border-slate-800/80">
            <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
              <div className="text-3xl font-black text-emerald-400">30.9%</div>
              <div className="text-xs text-slate-400 font-medium">Fuel & Distance Saved</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
              <div className="text-3xl font-black text-teal-400">94%</div>
              <div className="text-xs text-slate-400 font-medium">Hotspot Prediction Accuracy</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
              <div className="text-3xl font-black text-cyan-400">20–25 Mins</div>
              <div className="text-xs text-slate-400 font-medium">Dispatch Reaction Time</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
              <div className="text-3xl font-black text-indigo-400">25+</div>
              <div className="text-xs text-slate-400 font-medium">Municipal Zones Monitored</div>
            </div>
          </div>

        </div>
      </section>

      {/* Workflow Architecture Grid */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full space-y-16">
        
        <div className="text-center space-y-4">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">End-to-End Waste Operations Workflow</h2>
          <p className="text-slate-400 max-w-2xl mx-auto text-base">
            Every component connects to a unified intelligence loop: from citizen complaint to AI classification, VRP route optimization, live vehicle telemetry, and resolution verification.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          
          {/* Card 1 */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 hover:border-emerald-500/40 transition-colors space-y-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
              <MapPin className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">1. Citizen Reporting</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Browser Geolocation API + Leaflet map pin picker lets citizens upload waste photos, categorize waste, set severity, and track resolution timeline in real time.
            </p>
          </div>

          {/* Card 2 */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 hover:border-teal-500/40 transition-colors space-y-4">
            <div className="w-12 h-12 rounded-xl bg-teal-500/10 text-teal-400 flex items-center justify-center border border-teal-500/30">
              <Cpu className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">2. ML & Hotspot Intelligence</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              FastAPI microservice running Random Forest models evaluates report density, historical waste rates, and population metrics to predict future waste spikes 24h in advance.
            </p>
          </div>

          {/* Card 3 */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 hover:border-cyan-500/40 transition-colors space-y-4">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center border border-cyan-500/30">
              <Navigation className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">3. OR-Tools Route Optimization</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Solves Vehicle Routing Problem (VRP) constraints with Google OR-Tools. Respects vehicle capacity limits, priority scores, and calculates exact distance savings before dispatch.
            </p>
          </div>

        </div>

      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-800/80 py-8 bg-slate-950 text-center text-xs text-slate-500">
        <p>EcoRoute AI — Smart Waste Management & Citizen Reporting Platform (PSID 8-L)</p>
      </footer>

    </div>
  );
};
