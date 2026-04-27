import React from 'react';

export interface Redaction {
  label: string;
  box_2d: [number, number, number, number]; // [ymin, xmin, ymax, xmax]
}

interface SmartRedactedImageProps {
  imageUrl: string;
  redactions?: Redaction[];
  className?: string;
  alt?: string;
}

export const SmartRedactedImage: React.FC<SmartRedactedImageProps> = ({ 
  imageUrl, 
  redactions = [], 
  className = "", 
  alt = "Evidence" 
}) => {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <img src={imageUrl} alt={alt} className="w-full h-full object-cover" />
      
      {redactions && redactions.map((redaction, index) => {
        const [ymin, xmin, ymax, xmax] = redaction.box_2d;
        
        // Convert normalized coordinates to percentages
        // Handle both 0.0-1.0 and 0-1000 scales
        const isScale1000 = ymax > 2 || xmax > 2;
        const scale = isScale1000 ? 1000 : 1;
        
        const top = (ymin / scale) * 100;
        const left = (xmin / scale) * 100;
        const height = ((ymax - ymin) / scale) * 100;
        const width = ((xmax - xmin) / scale) * 100;

        return (
          <div 
            key={index}
            className="absolute backdrop-blur-[15px] bg-slate-900/20 shadow-[0_0_15px_rgba(0,0,0,0.5)] border border-white/10 rounded-sm"
            style={{
              top: `${top}%`,
              left: `${left}%`,
              height: `${height}%`,
              width: `${width}%`,
            }}
            title={`Redacted: ${redaction.label}`}
          >
             <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity bg-black/40">
                <span className="text-[8px] font-black uppercase text-white/80">{redaction.label}</span>
             </div>
          </div>
        );
      })}
    </div>
  );
};
