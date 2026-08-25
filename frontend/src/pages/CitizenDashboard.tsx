import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { EcoMap } from '../components/map/EcoMap';
import { WasteReport, WasteCategory, SeverityLevel, ReportStatus } from '../types/types';
import { 
  MapPin, 
  Camera, 
  Send, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Compass, 
  Filter, 
  Sparkles,
  PlusCircle,
  FileText,
  Home,
  Check,
  Circle,
  ChevronRight,
  UploadCloud,
  Trash2,
  RefreshCw,
  Eye,
  X,
  User as UserIcon,
  ArrowRight,
  ShieldCheck
} from 'lucide-react';

const STATUS_STEPS: { status: ReportStatus; label: string; desc: string }[] = [
  { status: 'PENDING', label: 'Submitted', desc: 'Complaint submitted with photo & GPS location' },
  { status: 'VERIFIED', label: 'Under Review', desc: 'Municipal team has reviewed the report' },
  { status: 'ASSIGNED', label: 'Vehicle Assigned', desc: 'Collection truck allocated to your area' },
  { status: 'IN_PROGRESS', label: 'Collection In Progress', desc: 'Truck is on the way for collection' },
  { status: 'RESOLVED', label: 'Resolved', desc: 'Waste has been cleared and verified' }
];

function getStatusStepIndex(status: ReportStatus): number {
  switch (status) {
    case 'PENDING': return 0;
    case 'VERIFIED': return 1;
    case 'ASSIGNED': return 2;
    case 'IN_PROGRESS': return 3;
    case 'RESOLVED': return 4;
    default: return 0;
  }
}

export const CitizenDashboard: React.FC = () => {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // Tab State: 'home' | 'report' | 'reports'
  const [activeTab, setActiveTab] = useState<'home' | 'report' | 'reports'>('home');
  
  // Handle tab from router state if passed
  useEffect(() => {
    if (location.state?.tab) {
      setActiveTab(location.state.tab as any);
    }
  }, [location.state]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Data states
  const [myReports, setMyReports] = useState<WasteReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  
  // Form State (Simple & Free of municipal jargon)
  const [category, setCategory] = useState<WasteCategory>('PLASTIC');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [selectedPos, setSelectedPos] = useState<[number, number] | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);
  const [fileToUpload, setFileToUpload] = useState<File | Blob | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  
  // GPS & Camera UI States
  const [gpsStatus, setGpsStatus] = useState<'REQUESTING' | 'ACTIVE' | 'DENIED' | 'UNAVAILABLE'>('REQUESTING');
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);

  // Status & Feedback
  const [submitSuccess, setSubmitSuccess] = useState<{ reportId: string; message: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modal Detail State
  const [selectedReportDetail, setSelectedReportDetail] = useState<WasteReport | null>(null);

  useEffect(() => {
    fetchMyReports();
  }, [user]);

  // Handle geolocation when tab changes
  useEffect(() => {
    if (activeTab === 'report') {
      requestGPSLocation();
    } else {
      closeCamera();
    }
  }, [activeTab]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const fetchMyReports = async () => {
    setFetching(true);
    try {
      const res = await api.get('/reports');
      if (res.data.reports) {
        // Filter strictly to current citizen's reports
        const filtered = res.data.reports.filter((r: WasteReport) => r.citizenId === user?._id || user?.role === 'ADMIN');
        setMyReports(filtered);
      }
    } catch (e) {
      console.warn('Error fetching citizen reports:', e);
    } finally {
      setFetching(false);
    }
  };

  // Browser Geolocation API Handler
  const requestGPSLocation = () => {
    if (!navigator.geolocation) {
      setGpsStatus('UNAVAILABLE');
      return;
    }
    setGpsStatus('REQUESTING');
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setSelectedPos([lat, lng]);
        setGpsStatus('ACTIVE');
        setIsLocating(false);
        setErrorMsg(null);
        
        // Reverse-geocode coordinates via OSM Nominatim
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
          const data = await res.json();
          if (data && data.display_name) {
            setAddress(data.display_name);
          } else {
            setAddress(`GPS Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
          }
        } catch (e) {
          setAddress(`GPS Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
        }
      },
      (error) => {
        console.warn('GPS permission denied or unavailable:', error.message);
        setIsLocating(false);
        if (error.code === 1) {
          setGpsStatus('DENIED');
        } else {
          setGpsStatus('UNAVAILABLE');
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // CAMERA IMPLEMENTATION
  const startCamera = async () => {
    setErrorMsg(null);
    setCapturedPhoto(null);
    setIsCameraOpen(true);
    setPhotoPreview(null);
    setUploadedPhotoUrl(null);
    setFileToUpload(null);
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } 
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      console.error('Camera access error:', err);
      setIsCameraOpen(false);
      setErrorMsg('Camera permission was denied. You can still upload an existing photo from your device.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg');
      setCapturedPhoto(dataUrl);
      stopCamera();
    }
  };

  const retakePhoto = () => {
    setCapturedPhoto(null);
    startCamera();
  };

  const usePhoto = () => {
    if (!capturedPhoto) return;
    setPhotoPreview(capturedPhoto);
    
    // Convert base64 dataUrl back to a Blob so we can upload it to the backend later
    const fetchBlob = async () => {
      try {
        const res = await fetch(capturedPhoto);
        const blob = await res.blob();
        setFileToUpload(blob);
      } catch (e) {
        console.error('Failed to convert base64 image to Blob:', e);
      }
    };
    fetchBlob();
    
    setIsCameraOpen(false);
    setCapturedPhoto(null);
  };

  const closeCamera = () => {
    stopCamera();
    setIsCameraOpen(false);
    setCapturedPhoto(null);
  };

  // Direct File Selection from Device
  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setErrorMsg('Invalid file format. Please upload a JPG, PNG, or WEBP image.');
      return;
    }

    // Validate size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Image size exceeds 5MB limit. Please select a smaller photo.');
      return;
    }

    setErrorMsg(null);
    setFileToUpload(file);

    const reader = new FileReader();
    reader.onload = () => {
      setPhotoPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setPhotoPreview(null);
    setUploadedPhotoUrl(null);
    setFileToUpload(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  // Submit Waste Report Form Handler
  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setErrorMsg('Please enter a brief description of the waste issue.');
      return;
    }

    if (!photoPreview || !fileToUpload) {
      setErrorMsg('Please upload or capture a photo of the waste before submitting the report.');
      return;
    }

    if (gpsStatus !== 'ACTIVE' || !selectedPos) {
      setErrorMsg('Please allow location access so we can determine where the waste is located.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSubmitSuccess(null);

    try {
      // 1. Generate Report ID
      const reportId = `ER-2026-${String(Math.floor(10000 + Math.random() * 90000))}`;
      
      // 2. Upload image file to MongoDB backend upload API (Cloudinary / Local Fallback)
      const formData = new FormData();
      formData.append('image', fileToUpload);

      const uploadRes = await api.post('/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      if (!uploadRes.data || !uploadRes.data.success) {
        throw new Error(uploadRes.data.message || 'Image upload failed.');
      }

      const downloadUrl = uploadRes.data.url;
      
      // 3. Post final report document including coordinates and image URL
      const res = await api.post('/reports', {
        category,
        severity: 'HIGH', // standard default
        description: description.trim(),
        latitude: selectedPos[0],
        longitude: selectedPos[1],
        address: address.trim() || 'Reported GPS Location',
        imageUrl: downloadUrl,
        reportId: reportId
      });

      if (res.data.success) {
        const rep = res.data.report;
        setSubmitSuccess({
          reportId: rep.reportId,
          message: 'Your waste complaint has been submitted successfully.'
        });
        setDescription('');
        handleRemovePhoto();
        fetchMyReports();
      } else {
        throw new Error(res.data.message || 'Submission failed');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Photo upload failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const pendingCount = myReports.filter(r => r.status === 'PENDING' || r.status === 'VERIFIED' || r.status === 'ASSIGNED' || r.status === 'IN_PROGRESS').length;
  const resolvedCount = myReports.filter(r => r.status === 'RESOLVED').length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-8">
      
      {/* Citizen Welcome Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>CITIZEN DASHBOARD</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-heading">
            Welcome, {user?.name || 'Citizen'}
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
            Help keep our city clean by reporting waste and tracking cleanup resolution.
          </p>
        </div>

        {/* Tab Switcher Pills */}
        <div className="flex items-center gap-1.5 p-1.5 bg-slate-900 border border-slate-800 rounded-2xl">
          <button
            onClick={() => setActiveTab('home')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'home'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>Overview</span>
          </button>

          <button
            onClick={() => { setActiveTab('report'); setSubmitSuccess(null); }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'report'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Report Waste</span>
          </button>

          <button
            onClick={() => setActiveTab('reports')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'reports'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>My Reports ({myReports.length})</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. OVERVIEW / HOME TAB                                                    */}
      {/* ========================================================================= */}
      {activeTab === 'home' && (
        <div className="space-y-8 animate-in fade-in">
          
          {/* Main Action Cards: [ REPORT WASTE ] & [ MY REPORTS ] */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            
            {/* Card 1: Report Waste */}
            <div 
              onClick={() => { setActiveTab('report'); setSubmitSuccess(null); }}
              className="bg-gradient-to-br from-emerald-950/40 via-slate-900 to-slate-900 border-2 border-emerald-500/40 hover:border-emerald-400 rounded-3xl p-7 shadow-2xl cursor-pointer transition-all transform hover:-translate-y-1 group"
            >
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <PlusCircle className="w-8 h-8 stroke-[2.5]" />
              </div>
              <h2 className="text-2xl font-extrabold text-white font-heading mb-2">
                Report a Waste Problem
              </h2>
              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed mb-6">
                Spotted overflowing garbage, illegal dumping, or plastic litter? Snap a photo, capture GPS, and submit in seconds.
              </p>
              <div className="flex items-center gap-2 text-emerald-400 font-extrabold text-xs">
                <span>Start New Report</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>

            {/* Card 2: My Reports */}
            <div 
              onClick={() => setActiveTab('reports')}
              className="bg-slate-900/90 border border-slate-800 hover:border-teal-500/40 rounded-3xl p-7 shadow-2xl cursor-pointer transition-all transform hover:-translate-y-1 group"
            >
              <div className="w-14 h-14 rounded-2xl bg-teal-500/20 text-teal-400 border border-teal-500/30 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <FileText className="w-8 h-8 stroke-[2.5]" />
              </div>
              <h2 className="text-2xl font-extrabold text-white font-heading mb-2">
                Track My Complaints
              </h2>
              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed mb-6">
                View status updates for your submitted reports from initial review to collection verification.
              </p>
              <div className="flex items-center gap-2 text-teal-400 font-extrabold text-xs">
                <span>View {myReports.length} Submitted Reports</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>

          </div>

          {/* Quick Summary & Profile Card */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-1 shadow-lg">
              <span className="text-xs font-bold text-slate-400 uppercase">My Total Reports</span>
              <div className="text-3xl font-black text-white font-heading">{myReports.length}</div>
              <span className="text-[11px] text-slate-500">Submitted by your account</span>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-1 shadow-lg">
              <span className="text-xs font-bold text-slate-400 uppercase">In Progress / Active</span>
              <div className="text-3xl font-black text-amber-400 font-heading">{pendingCount}</div>
              <span className="text-[11px] text-slate-500">Awaiting or undergoing cleanup</span>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-1 shadow-lg">
              <span className="text-xs font-bold text-slate-400 uppercase">Resolved Cleanups</span>
              <div className="text-3xl font-black text-emerald-400 font-heading">{resolvedCount}</div>
              <span className="text-[11px] text-slate-500">Successfully verified and cleared</span>
            </div>

          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. REPORT WASTE TAB                                                       */}
      {/* ========================================================================= */}
      {activeTab === 'report' && (
        <div className="space-y-6 animate-in fade-in">
          
          {/* Submission Success Screen */}
          {submitSuccess ? (
            <div className="bg-slate-900/90 border border-emerald-500/40 rounded-3xl p-8 text-center space-y-5 max-w-xl mx-auto shadow-2xl">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
              </div>

              <div>
                <span className="text-xs font-extrabold text-emerald-400 tracking-wider uppercase block mb-1">
                  Report Filed Successfully
                </span>
                <h2 className="text-2xl font-extrabold text-white font-heading">
                  Report ID: {submitSuccess.reportId}
                </h2>
                <p className="text-slate-300 text-xs sm:text-sm mt-2 max-w-md mx-auto">
                  {submitSuccess.message} Our municipal dispatchers and fleet have been alerted for pickup.
                </p>
              </div>

              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold">
                <Clock className="w-4 h-4" />
                <span>Status: PENDING</span>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-3">
                <button
                  onClick={() => setActiveTab('reports')}
                  className="w-full sm:w-auto py-3 px-6 rounded-xl font-bold text-xs bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors shadow-lg shadow-emerald-500/20"
                >
                  View in My Reports
                </button>
                <button
                  onClick={() => { setSubmitSuccess(null); }}
                  className="w-full sm:w-auto py-3 px-5 rounded-xl font-bold text-xs bg-slate-800 text-slate-300 hover:text-white transition-colors border border-slate-700"
                >
                  Submit Another Report
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              
              {/* Left Column: Simple Clean Form */}
              <div className="lg:col-span-6 bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5">
                <div className="border-b border-slate-800 pb-3.5">
                  <h2 className="text-xl font-extrabold text-white font-heading flex items-center gap-2">
                    <PlusCircle className="w-5 h-5 text-emerald-400" />
                    <span>Report a Waste Problem</span>
                  </h2>
                  <p className="text-slate-400 text-xs mt-0.5">
                    Fill out the short form below to report waste in your area.
                  </p>
                </div>

                {errorMsg && (
                  <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-bold flex items-center gap-2 animate-in fade-in">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <form onSubmit={handleSubmitReport} className="space-y-4 text-xs">
                  
                  {/* 1. Waste Category */}
                  <div className="space-y-1.5">
                    <label className="block font-bold text-slate-300">1. Waste Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as WasteCategory)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-100 font-semibold focus:border-emerald-500 focus:outline-none transition-colors"
                    >
                      <option value="PLASTIC">Plastic Waste (Bottles, wrappers, polythene)</option>
                      <option value="ORGANIC">Organic / Food Waste (Vegetable, fruits, kitchen)</option>
                      <option value="HOUSEHOLD">Household Garbage (General bin overflow)</option>
                      <option value="CONSTRUCTION">Construction & Debris (Rubble, bricks, dust)</option>
                      <option value="E_WASTE">E-Waste (Electronics, wires, appliances)</option>
                      <option value="MEDICAL">Medical Waste (Bandages, medicines)</option>
                      <option value="MIXED">Mixed Trash / General Litter</option>
                      <option value="OTHER">Other Category</option>
                    </select>
                  </div>

                  {/* 2. Short Description */}
                  <div className="space-y-1.5">
                    <label className="block font-bold text-slate-300">2. Description</label>
                    <textarea
                      rows={3}
                      required
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Briefly describe the location, size, or issue (e.g. Overfilled bins near the bus stop)..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-100 font-medium focus:border-emerald-500 focus:outline-none transition-colors"
                    />
                  </div>

                  {/* 3. Direct Photo Upload / Capture (NO URL INPUT) */}
                  <div className="space-y-2">
                    <label className="block font-bold text-slate-300">3. Waste Photo</label>
                    
                    {/* Hidden Native File Inputs */}
                    <input 
                      type="file" 
                      ref={fileInputRef}
                      accept="image/jpeg,image/jpg,image/png,image/webp"
                      onChange={handlePhotoSelect}
                      className="hidden"
                    />

                    {isCameraOpen ? (
                      <div className="border-2 border-slate-800 rounded-2xl p-4 bg-slate-950 text-center space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                          <span className="font-bold text-xs text-white">Live Camera Preview</span>
                          <button 
                            type="button" 
                            onClick={closeCamera} 
                            className="p-1 rounded bg-slate-900 text-slate-400 hover:text-white"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        
                        {!capturedPhoto ? (
                          <div className="space-y-4">
                            <div className="h-64 rounded-xl overflow-hidden bg-black border border-slate-800 relative">
                              <video 
                                ref={videoRef} 
                                autoPlay 
                                playsInline 
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={capturePhoto}
                              className="w-full py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs"
                            >
                              CAPTURE PHOTO
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            <div className="h-64 rounded-xl overflow-hidden bg-black border border-slate-800 relative">
                              <img 
                                src={capturedPhoto} 
                                alt="Captured" 
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={retakePhoto}
                                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 font-bold text-xs"
                              >
                                RETAKE
                              </button>
                              <button
                                type="button"
                                onClick={usePhoto}
                                className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs"
                              >
                                USE PHOTO
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : !photoPreview ? (
                      <div className="border-2 border-dashed border-slate-700 hover:border-emerald-500/60 rounded-2xl p-5 text-center bg-slate-950/60 transition-colors space-y-3">
                        <div className="w-12 h-12 rounded-full bg-slate-900 border border-slate-700 text-emerald-400 flex items-center justify-center mx-auto">
                          <Camera className="w-6 h-6" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-white">Upload Waste Photo</p>
                          <p className="text-[10px] text-slate-400">Choose an image from your device or use camera</p>
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={loading}
                            className="py-2 px-4 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 text-xs font-bold transition-all flex items-center gap-1.5"
                          >
                            <UploadCloud className="w-4 h-4 text-emerald-400" />
                            <span>UPLOAD FROM DEVICE</span>
                          </button>

                          <button
                            type="button"
                            onClick={startCamera}
                            disabled={loading}
                            className="py-2 px-4 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 text-xs font-bold transition-all flex items-center gap-1.5"
                          >
                            <Camera className="w-4 h-4 text-teal-400" />
                            <span>TAKE PHOTO</span>
                          </button>
                        </div>
                        <p className="text-[10px] text-slate-500">Supports JPG, PNG, WEBP (Max 5MB)</p>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3 space-y-2 relative">
                        <div className="h-44 rounded-xl overflow-hidden relative bg-black">
                          <img 
                            src={photoPreview} 
                            alt="Waste Preview" 
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] text-emerald-400 font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Photo Attached
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="text-[11px] text-slate-300 hover:text-white font-semibold underline"
                            >
                              Change Photo
                            </button>
                            <button
                              type="button"
                              onClick={handleRemovePhoto}
                              className="text-[11px] text-rose-400 hover:text-rose-300 font-semibold flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" /> Remove Photo
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 4. Location Address Input */}
                  <div className="space-y-1.5">
                    <label className="block font-bold text-slate-300">4. Location / Landmark</label>
                    <input
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="e.g. Near Bus Station, CG Road, Navrangpura"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-100 font-medium focus:border-emerald-500 focus:outline-none transition-colors"
                    />
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={loading || uploadingImage}
                    className="w-full py-3.5 px-4 rounded-xl font-extrabold text-slate-950 bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-400 hover:opacity-95 shadow-xl shadow-emerald-500/20 text-xs sm:text-sm transition-transform active:scale-98 flex items-center justify-center gap-2 mt-2"
                  >
                    {loading ? (
                      <span className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-slate-950 border-t-transparent" />
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>SUBMIT WASTE REPORT</span>
                      </>
                    )}
                  </button>

                </form>
              </div>

              {/* Right Column: Location Map */}
              <div className="lg:col-span-6 space-y-4">
                <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-2xl space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div>
                      <h3 className="font-extrabold text-sm text-white font-heading">
                        Pin Location on Map
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        {gpsStatus === 'ACTIVE' 
                          ? 'We have detected your location. You can click anywhere on the map to adjust.' 
                          : 'Location access is required to report waste.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={requestGPSLocation}
                      disabled={isLocating}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 transition-colors shadow-sm"
                    >
                      <Compass className={`w-3.5 h-3.5 ${isLocating ? 'animate-spin' : ''}`} />
                      <span>{gpsStatus === 'REQUESTING' ? 'Locating...' : 'Refresh GPS'}</span>
                    </button>
                  </div>

                  {gpsStatus === 'ACTIVE' && selectedPos ? (
                    <>
                      <div className="h-[360px] rounded-2xl overflow-hidden border border-slate-800 relative">
                        <EcoMap
                          reports={[]}
                          center={selectedPos}
                          zoom={15}
                          selectedLocation={selectedPos}
                          onLocationSelect={(lat, lng) => {
                            setSelectedPos([lat, lng]);
                            // Set manual selected location address
                            setAddress(`Selected Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
                            // Reverse geocode manual click too
                            fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`)
                              .then(r => r.json())
                              .then(data => {
                                if (data && data.display_name) setAddress(data.display_name);
                              }).catch(() => {});
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                        <span>Selected GPS: <code className="text-emerald-400">{selectedPos[0].toFixed(4)}, {selectedPos[1].toFixed(4)}</code></span>
                        <span>📍 Click map to relocate</span>
                      </div>
                    </>
                  ) : (
                    <div className="h-[360px] rounded-2xl border-2 border-dashed border-slate-800 bg-slate-950/60 flex flex-col items-center justify-center p-6 text-center space-y-4">
                      <div className="w-16 h-16 rounded-full bg-slate-900 border border-slate-700 text-rose-400 flex items-center justify-center animate-pulse">
                        <MapPin className="w-8 h-8" />
                      </div>
                      <div className="max-w-xs space-y-2">
                        <h4 className="font-extrabold text-sm text-white">Location Access Required</h4>
                        <p className="text-xs text-slate-400 font-medium">
                          {gpsStatus === 'DENIED' 
                            ? 'Location permission was denied. Please enable location permissions in your browser settings to proceed.' 
                            : 'EcoRoute AI needs your current GPS coordinates to determine the precise location of the waste.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={requestGPSLocation}
                        className="py-2.5 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition-all shadow-lg shadow-emerald-500/25"
                      >
                        Allow Location Access
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. MY REPORTS TAB                                                         */}
      {/* ========================================================================= */}
      {activeTab === 'reports' && (
        <div className="space-y-6 animate-in fade-in">
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-xl font-extrabold text-white font-heading flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-400" />
                <span>My Submitted Reports ({myReports.length})</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Click any report to view photo, location, and resolution timeline.
              </p>
            </div>

            <button
              onClick={fetchMyReports}
              disabled={fetching}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition-all self-start sm:self-auto flex items-center gap-1.5 text-xs font-bold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${fetching ? 'animate-spin text-emerald-400' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {/* Reports Grid */}
          {myReports.length === 0 ? (
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-12 text-center space-y-4 shadow-xl">
              <FileText className="w-12 h-12 text-slate-600 mx-auto" />
              <h3 className="text-lg font-bold text-white font-heading">No Reports Submitted Yet</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                You haven&apos;t filed any waste complaints yet. Click the button below to submit your first report.
              </p>
              <button
                onClick={() => { setActiveTab('report'); setSubmitSuccess(null); }}
                className="py-2.5 px-5 rounded-xl font-bold text-xs bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors shadow-lg shadow-emerald-500/20 inline-flex items-center gap-1.5"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Report Waste Now</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {myReports.map((r) => (
                <div
                  key={r._id || r.reportId}
                  onClick={() => setSelectedReportDetail(r)}
                  className="bg-slate-900/90 border border-slate-800 hover:border-emerald-500/50 rounded-2xl overflow-hidden shadow-xl cursor-pointer transition-all transform hover:-translate-y-0.5 space-y-3 p-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    {/* Photo thumbnail if available */}
                    {r.imageUrl && (
                      <div className="h-36 rounded-xl overflow-hidden bg-slate-950 border border-slate-800 relative">
                        <img 
                          src={r.imageUrl} 
                          alt="Waste Report" 
                          className="w-full h-full object-cover"
                        />
                        <span className={`absolute top-2 right-2 px-2.5 py-0.5 rounded-full text-[10px] font-black border backdrop-blur-md ${
                          r.status === 'RESOLVED' ? 'bg-emerald-500/30 text-emerald-300 border-emerald-500/50' :
                          r.status === 'ASSIGNED' ? 'bg-cyan-500/30 text-cyan-300 border-cyan-500/50' :
                          r.status === 'IN_PROGRESS' ? 'bg-blue-500/30 text-blue-300 border-blue-500/50' :
                          'bg-amber-500/30 text-amber-300 border-amber-500/50'
                        }`}>
                          {r.status}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <span className="font-mono font-black text-emerald-400 text-xs">#{r.reportId}</span>
                      <span className="text-[10px] font-bold text-slate-400 bg-slate-950 px-2 py-0.5 rounded-md border border-slate-800">
                        {r.category}
                      </span>
                    </div>

                    <p className="text-slate-200 text-xs font-medium line-clamp-2">
                      {r.description}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400">
                    <span className="truncate max-w-[180px]">📍 {r.address}</span>
                    <span className="text-emerald-400 font-bold flex items-center gap-0.5">
                      <span>View</span> <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

        </div>
      )}

      {/* ========================================================================= */}
      {/* REPORT DETAIL & TIMELINE MODAL                                            */}
      {/* ========================================================================= */}
      {selectedReportDetail && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-2xl space-y-5 relative max-h-[90vh] overflow-y-auto">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3.5">
              <div>
                <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">
                  Waste Complaint Details
                </span>
                <h3 className="text-xl font-extrabold text-white font-heading">
                  Report #{selectedReportDetail.reportId}
                </h3>
              </div>
              <button
                onClick={() => setSelectedReportDetail(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Photo Preview if present */}
            {selectedReportDetail.imageUrl && (
              <div className="h-48 rounded-2xl overflow-hidden border border-slate-800 bg-slate-950">
                <img 
                  src={selectedReportDetail.imageUrl} 
                  alt="Waste Detail" 
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* Basic Info */}
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">{selectedReportDetail.category} Waste</span>
                <span className="text-slate-400">
                  {new Date(selectedReportDetail.reportedAt).toLocaleDateString()}
                </span>
              </div>
              <p className="text-slate-300">{selectedReportDetail.description}</p>
              <p className="text-slate-400 text-[11px] pt-1">📍 {selectedReportDetail.address}</p>
            </div>

            {/* Simple Human-Friendly Status Timeline */}
            <div className="space-y-3">
              <h4 className="font-bold text-xs text-white">Complaint Resolution Timeline</h4>
              
              <div className="space-y-2">
                {STATUS_STEPS.map((step, idx) => {
                  const currentIdx = getStatusStepIndex(selectedReportDetail.status);
                  const isDone = idx <= currentIdx;
                  const isCurrent = idx === currentIdx;
                  return (
                    <div 
                      key={step.status} 
                      className={`p-3 rounded-xl border flex items-center gap-3 transition-colors ${
                        isCurrent 
                          ? 'bg-emerald-500/10 border-emerald-500 text-white' 
                          : isDone 
                          ? 'bg-slate-950 border-slate-800/80 text-slate-300' 
                          : 'bg-slate-950/40 border-slate-850 text-slate-600'
                      }`}
                    >
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                        isDone ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-500'
                      }`}>
                        {isDone ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : idx + 1}
                      </div>

                      <div className="flex-1">
                        <span className={`block font-bold text-xs ${isCurrent ? 'text-emerald-400' : isDone ? 'text-white' : 'text-slate-500'}`}>
                          {step.label}
                        </span>
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          {step.desc}
                        </span>
                      </div>

                      {isCurrent && (
                        <span className="text-[10px] font-black text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded-full">
                          CURRENT
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Close */}
            <div className="pt-2">
              <button
                onClick={() => setSelectedReportDetail(null)}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-bold transition-colors"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
