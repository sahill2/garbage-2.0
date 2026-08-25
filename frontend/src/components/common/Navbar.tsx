import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { 
  Recycle, 
  MapPin, 
  Truck, 
  BarChart3, 
  Navigation, 
  ShieldAlert, 
  User as UserIcon,
  LogOut,
  PlusCircle,
  FileText,
  Home,
  CheckCircle2,
  Layers
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, logout, isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path: string) => location.pathname === path;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getHomeLink = () => {
    if (!user) return '/';
    if (user.role === 'CITIZEN') return '/citizen';
    if (user.role === 'DRIVER') return '/driver';
    if (user.role === 'ADMIN') return '/admin';
    return '/';
  };

  return (
    <nav className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 shadow-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Brand & Logo */}
          <div className="flex items-center space-x-3">
            <Link to={getHomeLink()} className="flex items-center space-x-2.5 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 p-2 text-slate-950 flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform">
                <Recycle className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div>
                <span className="text-xl font-extrabold tracking-tight text-white flex items-center gap-1.5 font-heading">
                  EcoRoute <span className="text-emerald-400 font-black">AI</span>
                </span>
                <span className="block text-[10px] font-semibold text-slate-400 tracking-wider uppercase -mt-1">
                  {user?.role === 'CITIZEN' ? 'Citizen Portal' :
                   user?.role === 'DRIVER' ? 'Driver Navigation' :
                   user?.role === 'ADMIN' ? 'Municipal Operations' : 'Smart Waste Platform'}
                </span>
              </div>
            </Link>
          </div>

          {/* DYNAMIC ROLE-BASED NAVIGATION LINKS */}
          <div className="hidden md:flex items-center space-x-1">
            
            {/* 1. CITIZEN LINKS */}
            {user?.role === 'CITIZEN' && (
              <>
                <Link
                  to="/citizen"
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    isActive('/citizen')
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white border border-transparent'
                  }`}
                >
                  <Home className="w-4 h-4" />
                  <span>Citizen Dashboard</span>
                </Link>

                <Link
                  to="/citizen"
                  state={{ tab: 'report' }}
                  className="flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-300 hover:bg-slate-800 hover:text-white border border-transparent transition-all"
                >
                  <PlusCircle className="w-4 h-4 text-emerald-400" />
                  <span>Report Waste</span>
                </Link>

                <Link
                  to="/citizen"
                  state={{ tab: 'reports' }}
                  className="flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-300 hover:bg-slate-800 hover:text-white border border-transparent transition-all"
                >
                  <FileText className="w-4 h-4 text-teal-400" />
                  <span>My Reports</span>
                </Link>

                <Link
                  to="/profile"
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    isActive('/profile')
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white border border-transparent'
                  }`}
                >
                  <UserIcon className="w-4 h-4" />
                  <span>Profile</span>
                </Link>
              </>
            )}

            {/* 2. DRIVER LINKS */}
            {user?.role === 'DRIVER' && (
              <>
                <Link
                  to="/driver"
                  className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                    isActive('/driver')
                      ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white border border-transparent'
                  }`}
                >
                  <Navigation className="w-4 h-4 text-cyan-400" />
                  <span>Driver Console</span>
                </Link>

                <Link
                  to="/profile"
                  className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                    isActive('/profile')
                      ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white border border-transparent'
                  }`}
                >
                  <UserIcon className="w-4 h-4" />
                  <span>Driver Profile</span>
                </Link>
              </>
            )}

            {/* 3. ADMIN LINKS */}
            {user?.role === 'ADMIN' && (
              <>
                <Link
                  to="/admin"
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    isActive('/admin')
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white border border-transparent'
                  }`}
                >
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  <span>Command Center</span>
                </Link>

                <Link
                  to="/vehicles"
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    isActive('/vehicles')
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white border border-transparent'
                  }`}
                >
                  <Truck className="w-4 h-4" />
                  <span>Fleet Management</span>
                </Link>

                <Link
                  to="/analytics"
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    isActive('/analytics')
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white border border-transparent'
                  }`}
                >
                  <BarChart3 className="w-4 h-4" />
                  <span>Analytics</span>
                </Link>

                <Link
                  to="/profile"
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    isActive('/profile')
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white border border-transparent'
                  }`}
                >
                  <UserIcon className="w-4 h-4" />
                  <span>Admin Profile</span>
                </Link>
              </>
            )}

            {/* 4. UNAUTHENTICATED LINKS */}
            {!isAuthenticated && (
              <>
                <Link
                  to="/"
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    isActive('/')
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white border border-transparent'
                  }`}
                >
                  <Home className="w-4 h-4" />
                  <span>Home</span>
                </Link>

                <Link
                  to="/login"
                  className="flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-300 hover:bg-slate-800 hover:text-white border border-transparent transition-all"
                >
                  <MapPin className="w-4 h-4 text-emerald-400" />
                  <span>Report Waste</span>
                </Link>
              </>
            )}

          </div>

          {/* User Session Info / Auth Actions */}
          <div className="flex items-center space-x-3">
            {user ? (
              <div className="flex items-center space-x-3">
                <Link to="/profile" className="flex items-center space-x-2 group">
                  {user.profilePhoto ? (
                    <img 
                      src={user.profilePhoto} 
                      alt={user.name} 
                      className="w-8 h-8 rounded-full object-cover border border-slate-700 group-hover:border-emerald-400 transition-colors"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-emerald-400 group-hover:border-emerald-400 transition-colors">
                      {user.name?.charAt(0).toUpperCase() || 'U'}
                    </div>
                  )}
                  <div className="hidden sm:block text-left">
                    <span className="block text-xs font-bold text-white leading-tight group-hover:text-emerald-400 transition-colors">
                      {user.name}
                    </span>
                    <span className="block text-[10px] text-slate-400 uppercase font-semibold">
                      {user.role}
                    </span>
                  </div>
                </Link>

                <button
                  onClick={handleLogout}
                  title="Logout"
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-slate-800 transition-colors flex items-center gap-1 text-xs font-semibold"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline text-[11px]">Logout</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-2">
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 text-xs font-black hover:opacity-95 shadow-md shadow-emerald-500/20 transition-all flex items-center gap-1.5"
                >
                  <UserIcon className="w-3.5 h-3.5" />
                  <span>Portal Login</span>
                </Link>
              </div>
            )}
          </div>

        </div>
      </div>
    </nav>
  );
};
