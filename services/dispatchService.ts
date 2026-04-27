export interface TraumaReport {
  traumaType: string;
  severity_1_to_10: number;
  primaryActionText: string;
  ttsAudioScript: string;
  targetBoundingBox: [number, number, number, number];
}

export const dispatchService = {
  dispatchEmergency: async (location: { lat: number; lng: number }, report: TraumaReport) => {
    // In a real application, this would use Firebase Firestore:
    // await addDoc(collection(db, 'EmergencyDispatch'), { location, report, timestamp: Date.now() });
    
    console.log("🔥 [BACKGROUND DISPATCH] EMERGENCY DISPATCHED TO FIRESTORE 🔥");
    console.log("📍 Location:", location);
    console.log("🏥 Trauma Report:", report);
    
    // Simulate network delay
    return new Promise(resolve => setTimeout(resolve, 500));
  }
};
