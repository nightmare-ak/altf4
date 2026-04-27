import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { IncidentCluster, UserRole, canViewClearEvidence, canViewRealIdentity } from '../types';
import { getSeverityColor, CATEGORY_ICONS } from '../constants';
import { Calendar, User, ShieldCheck, Mail, Lock, Eye, ChevronLeft, ChevronRight, Layers } from 'lucide-react';
import { SmartRedactedImage } from './SmartRedactedImage';

interface Props {
  clusters: IncidentCluster[];
  userLocation: [number, number];
  currentRole: UserRole;
}

const createCustomIcon = (severity: number, count: number) => {
  const color = getSeverityColor(severity);
  const badgeHtml = count > 1 ? `
    <div style="
      position: absolute;
      top: -8px;
      right: -8px;
      background: #ef4444;
      color: white;
      font-size: 10px;
      font-weight: 900;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 2px solid #020617;
      box-shadow: 0 2px 4px rgba(0,0,0,0.5);
      z-index: 10;
      transform: rotate(45deg); /* counteract the parent rotation */
    ">${count}</div>
  ` : '';

  return L.divIcon({
    html: `
      <div style="position: relative;">
        <div style="
          background-color: ${color};
          width: 28px;
          height: 28px;
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          display: flex;
          align-items: center;
          justify-content: center;
          border: 3px solid #020617;
          box-shadow: 0 4px 12px rgba(0,0,0,0.5);
        ">
          <div style="
            width: 8px;
            height: 8px;
            background: white;
            border-radius: 50%;
            transform: rotate(45deg);
          "></div>
          ${badgeHtml}
        </div>
      </div>
    `,
    className: 'custom-marker',
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });
};

const ChangeView: React.FC<{ center: [number, number] }> = ({ center }) => {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
};

const formatEventTime = (timestamp: number) => {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hour12: true
  }).format(new Date(timestamp));
};

export const ReportMap: React.FC<Props> = ({ clusters, userLocation, currentRole }) => {
  const isHighTier = canViewRealIdentity(currentRole);
  const canSeeClearly = canViewClearEvidence(currentRole);

  const [activeImageIndices, setActiveImageIndices] = useState<Record<string, number>>({});

  const nextImage = (e: React.MouseEvent, clusterId: string, max: number) => {
    e.stopPropagation();
    setActiveImageIndices(prev => ({
      ...prev,
      [clusterId]: Math.min((prev[clusterId] || 0) + 1, max - 1)
    }));
  };

  const prevImage = (e: React.MouseEvent, clusterId: string) => {
    e.stopPropagation();
    setActiveImageIndices(prev => ({
      ...prev,
      [clusterId]: Math.max((prev[clusterId] || 0) - 1, 0)
    }));
  };

  return (
    <div className="w-full h-full relative p-4">
      <MapContainer 
        center={userLocation} 
        zoom={13} 
        scrollWheelZoom={true}
        className="h-full w-full shadow-2xl shadow-black/50 overflow-hidden"
      >
        <TileLayer
          attribution='&copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager_labels_under/{z}/{x}/{y}{r}.png"
        />
        <ChangeView center={userLocation} />
        
        {clusters.map((cluster) => {
          const reportCount = cluster.reports.length;
          const activeIndex = activeImageIndices[cluster.id] || 0;
          const currentReport = cluster.reports[activeIndex];

          return (
            <Marker 
              key={cluster.id} 
              position={[cluster.location.lat, cluster.location.lng]}
              icon={createCustomIcon(cluster.severity, reportCount)}
            >
              <Popup className="m3-popup custom-leaflet-popup">
                <div className="w-72 p-1 font-sans text-slate-100 bg-slate-950 rounded-2xl overflow-hidden">
                  <div className="p-4 bg-gradient-to-br from-slate-900 to-slate-950">
                    
                    {/* Header */}
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="p-3 rounded-2xl bg-red-500/10 text-red-500 border border-red-500/20 shadow-inner">
                          {CATEGORY_ICONS[cluster.category]}
                        </div>
                        <div>
                          <h3 className="font-bold text-lg text-white leading-none mb-1">{cluster.category} Incident</h3>
                          <div className="flex items-center gap-2">
                             <span className="text-[10px] font-black uppercase text-red-400 tracking-widest">Max Severity {cluster.severity}/10</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Image Gallery */}
                    <div className="relative w-full h-40 rounded-2xl mb-4 overflow-hidden border border-white/5 shadow-2xl group">
                      <div 
                        className="flex transition-transform duration-500 ease-out h-full"
                        style={{ transform: `translateX(-${activeIndex * 100}%)` }}
                      >
                        {cluster.reports.map((report) => (
                          <div key={report.id} className="min-w-full h-full relative">
                            <SmartRedactedImage 
                              imageUrl={report.imageUrl} 
                              redactions={report.redactions}
                              alt="Crisis Evidence" 
                              className={`w-full h-full object-cover ${!canSeeClearly ? 'blur-md grayscale' : ''}`}
                            />
                            {!canSeeClearly && (
                              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/60 backdrop-blur-[2px]">
                                <Lock className="w-6 h-6 text-white/50 mb-1" />
                                <span className="text-[8px] font-black uppercase tracking-widest text-white/70">Privacy Protected</span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Navigation Controls */}
                      {reportCount > 1 && (
                        <>
                          <button 
                            onClick={(e) => prevImage(e, cluster.id)}
                            disabled={activeIndex === 0}
                            className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/50 text-white backdrop-blur-md disabled:opacity-30 hover:bg-black/80 transition-all z-10"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={(e) => nextImage(e, cluster.id, reportCount)}
                            disabled={activeIndex === reportCount - 1}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/50 text-white backdrop-blur-md disabled:opacity-30 hover:bg-black/80 transition-all z-10"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1 z-10">
                            {cluster.reports.map((_, i) => (
                              <div key={i} className={`h-1.5 rounded-full transition-all ${i === activeIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/40'}`} />
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                    
                    {/* Summary */}
                    <p className="text-sm text-slate-300 mb-4 italic leading-relaxed">"{cluster.summary}"</p>
                    
                    {/* Meta Info */}
                    <div className="space-y-3 border-t border-white/5 pt-4">
                      {reportCount > 1 && (
                        <div className="flex items-center justify-center gap-2 py-1.5 px-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-400">
                          <Layers className="w-3.5 h-3.5" />
                          <span className="text-[9px] font-black uppercase tracking-widest">Corroborated by {reportCount} Guardians</span>
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3 h-3" />
                          {formatEventTime(currentReport.timestamp)}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1 p-3 bg-white/5 rounded-xl border border-white/5">
                        <div className="flex items-center gap-2">
                          <User className="w-3 h-3 text-blue-400" />
                          <span className="text-[10px] font-black text-slate-300 uppercase tracking-wider">
                            {isHighTier ? currentReport.userDisplayName : "Anonymous Guardian"}
                          </span>
                          {!isHighTier && (
                            <span title="Identity Masked">
                              <ShieldCheck className="w-3 h-3 text-slate-500" />
                            </span>
                          )}
                        </div>
                        
                        {isHighTier && (
                          <div className="flex items-center gap-2 mt-1 border-t border-white/5 pt-1">
                            <Mail className="w-3 h-3 text-slate-500" />
                            <span className="text-[9px] font-mono text-slate-500 break-all">{currentReport.userEmail}</span>
                          </div>
                        )}
                      </div>
                    </div>

                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
};
