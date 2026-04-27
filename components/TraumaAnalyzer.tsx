import React, { useState, useRef, useEffect } from 'react';
import { analyzeTrauma } from '../services/geminiService';
import { dispatchService, TraumaReport } from '../services/dispatchService';
import { Activity, AlertTriangle, Loader2 } from 'lucide-react';

export const TraumaAnalyzer: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [report, setReport] = useState<TraumaReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
      window.speechSynthesis.cancel();
    };
  }, []);

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      setError("Camera access is required for the Co-Pilot.");
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
  };

  const handleAnalyze = async () => {
    if (!videoRef.current) return;

    setIsAnalyzing(true);
    setError(null);
    setReport(null);

    try {
      // Capture frame
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error("Canvas context error");
      
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const frameBase64 = canvas.toDataURL('image/jpeg', 0.8);

      // Gemini Analysis
      const analysis = await analyzeTrauma(frameBase64);
      setReport(analysis);

      // Speak TTS
      window.speechSynthesis.cancel(); // cancel previous
      const utterance = new SpeechSynthesisUtterance(analysis.ttsAudioScript);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);

      // Background Dispatch
      if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition((pos) => {
          dispatchService.dispatchEmergency(
            { lat: pos.coords.latitude, lng: pos.coords.longitude },
            analysis
          );
        }, () => {
          // Send without location if denied
          dispatchService.dispatchEmergency({ lat: 0, lng: 0 }, analysis);
        });
      } else {
        dispatchService.dispatchEmergency({ lat: 0, lng: 0 }, analysis);
      }

    } catch (err: any) {
      setError(err.message || "Failed to analyze the scene.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Render bounding box
  const renderBoundingBox = () => {
    if (!report || !report.targetBoundingBox) return null;
    const [ymin, xmin, ymax, xmax] = report.targetBoundingBox;
    
    const isScale1000 = ymax > 2 || xmax > 2;
    const scale = isScale1000 ? 1000 : 1;
    
    const top = (ymin / scale) * 100;
    const left = (xmin / scale) * 100;
    const height = ((ymax - ymin) / scale) * 100;
    const width = ((xmax - xmin) / scale) * 100;

    return (
      <div 
        className="absolute border-4 border-red-500 bg-red-500/20 shadow-[0_0_30px_rgba(239,68,68,0.8)] animate-pulse rounded-2xl"
        style={{
          top: `${top}%`,
          left: `${left}%`,
          height: `${height}%`,
          width: `${width}%`,
        }}
      >
        <div className="absolute -top-6 left-0 bg-red-600 text-white text-xs font-black px-2 py-1 uppercase tracking-widest rounded-md">
          TARGET ZONE
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black z-[100] flex flex-col items-center justify-center overflow-hidden">
      {/* Camera Feed */}
      <video 
        ref={videoRef} 
        autoPlay 
        playsInline 
        className="absolute inset-0 w-full h-full object-cover opacity-80"
      />

      {/* AR Overlays */}
      {renderBoundingBox()}

      {/* Primary Action Text Overlay */}
      {report && (
        <div className="absolute top-1/4 w-full px-4 text-center z-10 animate-in fade-in slide-in-from-top-10">
          <div className="inline-block bg-black/80 backdrop-blur-md border-4 border-red-600 rounded-[2rem] p-6 shadow-[0_0_50px_rgba(239,68,68,0.5)]">
            <h1 className="text-4xl sm:text-6xl font-black text-red-500 uppercase tracking-tighter leading-none mb-2">
              {report.primaryActionText}
            </h1>
            <p className="text-white text-sm font-bold uppercase tracking-widest opacity-80">
              Severity: {report.severity_1_to_10}/10 • {report.traumaType}
            </p>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="absolute bottom-32 w-full px-6 flex flex-col gap-4 z-20">
        {error && (
          <div className="p-4 bg-red-500/90 text-white rounded-2xl text-center font-bold shadow-xl animate-in fade-in">
            <AlertTriangle className="w-6 h-6 inline-block mb-1" /> {error}
          </div>
        )}
        
        <button
          onClick={handleAnalyze}
          disabled={isAnalyzing}
          className="w-full py-6 bg-red-600 hover:bg-red-500 active:scale-95 text-white rounded-[2.5rem] font-black text-xl tracking-tighter uppercase shadow-[0_0_40px_rgba(239,68,68,0.4)] transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:active:scale-100"
        >
          {isAnalyzing ? (
            <><Loader2 className="w-8 h-8 animate-spin" /> ANALYZING SCENE...</>
          ) : (
            <><Activity className="w-8 h-8" /> ASSESS TRAUMA</>
          )}
        </button>
      </div>
    </div>
  );
};
