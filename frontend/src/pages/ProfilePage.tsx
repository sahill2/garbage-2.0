import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { 
  User as UserIcon, 
  Mail, 
  Phone, 
  MapPin, 
  Camera, 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle, 
  Truck, 
  UploadCloud, 
  Save, 
  Trash2,
  Sparkles
} from 'lucide-react';

export const ProfilePage: React.FC = () => {
  const { user, updateProfile, isLoading } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [profilePhoto, setProfilePhoto] = useState(user?.profilePhoto || '');
  
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setAddress(user.address || '');
      setProfilePhoto(user.profilePhoto || '');
    }
  }, [user]);

  // Handle Photo File Selection from OS / Mobile Camera
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setErrorMsg('Please select a valid image file (JPG, PNG, or WEBP).');
      return;
    }

    // Validate size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Image size exceeds 5MB limit. Please choose a smaller image.');
      return;
    }

    setErrorMsg(null);
    setUploadingPhoto(true);

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64Data = reader.result as string;
        // Upload to backend storage
        const res = await api.post('/upload', { image: base64Data, filename: file.name });
        if (res.data.success) {
          setProfilePhoto(res.data.url);
          setSuccessMsg('Profile photo uploaded! Click "Save Changes" to apply.');
        } else {
          throw new Error(res.data.message || 'Upload failed');
        }
      } catch (err: any) {
        setErrorMsg(err.response?.data?.message || err.message || 'Failed to upload photo');
      } finally {
        setUploadingPhoto(false);
      }
    };
    reader.onerror = () => {
      setErrorMsg('Failed to read selected image.');
      setUploadingPhoto(false);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Full Name is required');
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      await updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        profilePhoto
      });
      setSuccessMsg('Profile changes saved successfully!');
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save changes');
    }
  };

  const handleRemovePhoto = () => {
    setProfilePhoto('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-8">
      
      {/* Header */}
      <div className="border-b border-slate-800 pb-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 mb-2">
          <Sparkles className="w-3.5 h-3.5" />
          <span>ACCOUNT SETTINGS</span>
        </div>
        <h1 className="text-3xl font-extrabold text-white font-heading">
          {user?.role === 'CITIZEN' ? 'Citizen Profile' :
           user?.role === 'DRIVER' ? 'Driver Profile' : 'Administrator Profile'}
        </h1>
        <p className="text-slate-400 text-sm mt-1">
          Manage your personal details, contact information, and account settings.
        </p>
      </div>

      {/* Main Profile Card */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-7">
        
        {/* Alerts */}
        {errorMsg && (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-bold flex items-center gap-2.5 animate-in fade-in">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-2.5 animate-in fade-in">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Profile Avatar / Direct Photo Upload Section */}
        <div className="flex flex-col sm:flex-row items-center gap-6 border-b border-slate-800 pb-7">
          <div className="relative">
            {profilePhoto ? (
              <img 
                src={profilePhoto} 
                alt="Profile Preview" 
                className="w-28 h-28 rounded-full object-cover border-4 border-emerald-500/40 shadow-xl"
              />
            ) : (
              <div className="w-28 h-28 rounded-full bg-slate-950 border-4 border-slate-800 flex items-center justify-center text-3xl font-extrabold text-emerald-400">
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
            )}

            {uploadingPhoto && (
              <div className="absolute inset-0 bg-slate-950/75 rounded-full flex items-center justify-center">
                <div className="animate-spin rounded-full h-7 w-7 border-2 border-emerald-400 border-t-transparent" />
              </div>
            )}
          </div>

          <div className="space-y-2 text-center sm:text-left flex-1">
            <h3 className="font-extrabold text-lg text-white font-heading">{user?.name}</h3>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold">
                {user?.role} ACCOUNT
              </span>
              <span className="text-slate-400">{user?.email}</span>
            </div>

            {/* Photo Action Buttons */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-2">
              <input 
                type="file" 
                ref={fileInputRef}
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={handlePhotoSelect}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                className="py-2 px-4 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 text-xs font-bold transition-colors flex items-center gap-1.5"
              >
                <Camera className="w-4 h-4 text-emerald-400" />
                <span>Upload Profile Photo</span>
              </button>

              {profilePhoto && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-bold transition-colors flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>
            <p className="text-[10px] text-slate-500">Supports JPG, PNG, WEBP (Max 5MB)</p>
          </div>
        </div>

        {/* Profile Edit Form */}
        <form onSubmit={handleSubmit} className="space-y-5 text-xs">
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            
            {/* Full Name */}
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-300">Full Name</label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 font-semibold focus:border-emerald-500 focus:outline-none transition-colors"
                />
              </div>
            </div>

            {/* Email Address (Read-only for auth security) */}
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-300">Email Address (Login ID)</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                <input
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 text-slate-400 font-semibold cursor-not-allowed"
                />
              </div>
              <span className="text-[10px] text-slate-500">Email is tied to your login identity</span>
            </div>

            {/* Phone Number */}
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-300">Phone Number</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98123 45678"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 font-semibold focus:border-emerald-500 focus:outline-none transition-colors"
                />
              </div>
            </div>

            {/* Address / Ward */}
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-300">Residential Ward / Landmark</label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Navrangpura Ward, Ahmedabad"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 font-semibold focus:border-emerald-500 focus:outline-none transition-colors"
                />
              </div>
            </div>

          </div>

          {/* Driver specific info if user is DRIVER */}
          {user?.role === 'DRIVER' && (
            <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-2 text-xs">
              <div className="flex items-center gap-2 text-cyan-400 font-bold">
                <Truck className="w-4 h-4" />
                <span>Municipal Driver Assignment Details</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-300 text-[11px] pt-1">
                <div>Assigned Vehicle ID: <strong className="text-white">{user.assignedVehicleId || 'TRUCK-01'}</strong></div>
                <div>Fleet Depots: <strong className="text-white">Ahmedabad Central Depot</strong></div>
              </div>
            </div>
          )}

          {/* Save Changes Button */}
          <div className="pt-3">
            <button
              type="submit"
              disabled={isLoading || uploadingPhoto}
              className="py-3 px-6 rounded-xl font-extrabold text-xs sm:text-sm text-slate-950 bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-400 hover:opacity-95 shadow-xl shadow-emerald-500/20 transition-all flex items-center gap-2"
            >
              {isLoading ? (
                <span className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-slate-950 border-t-transparent" />
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save Profile Changes</span>
                </>
              )}
            </button>
          </div>

        </form>

      </div>

    </div>
  );
};
