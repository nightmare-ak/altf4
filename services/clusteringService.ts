import { Report, IncidentCluster } from '../types';

// Radius of the Earth in meters
const R = 6371e3; 

// Calculate distance in meters using Haversine formula
function getDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (value: number) => value * Math.PI / 180;
  
  const φ1 = toRad(lat1);
  const φ2 = toRad(lat2);
  const Δφ = toRad(lat2 - lat1);
  const Δλ = toRad(lon2 - lon1);

  const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ/2) * Math.sin(Δλ/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

  return R * c; // Distance in meters
}

const SPATIAL_RADIUS = 500; // 500 meters
const TEMPORAL_WINDOW = 2 * 60 * 60 * 1000; // 2 hours in milliseconds

export const clusterReports = (reports: Report[]): IncidentCluster[] => {
  const clusters: IncidentCluster[] = [];

  // Sort reports by timestamp (oldest first) to build clusters organically
  const sortedReports = [...reports].sort((a, b) => a.timestamp - b.timestamp);

  for (const report of sortedReports) {
    let merged = false;

    for (const cluster of clusters) {
      // Must be same category
      if (cluster.category !== report.category) continue;
      
      // Must be within temporal window of the cluster's most recent report
      if (Math.abs(report.timestamp - cluster.timestamp) > TEMPORAL_WINDOW) continue;

      // Must be within spatial radius of the cluster's centroid
      const distance = getDistance(
        report.location.lat, report.location.lng,
        cluster.location.lat, cluster.location.lng
      );

      if (distance <= SPATIAL_RADIUS) {
        // Merge report into cluster
        cluster.reports.push(report);
        
        // Update centroid
        const newLat = cluster.reports.reduce((sum, r) => sum + r.location.lat, 0) / cluster.reports.length;
        const newLng = cluster.reports.reduce((sum, r) => sum + r.location.lng, 0) / cluster.reports.length;
        cluster.location = { lat: newLat, lng: newLng };
        
        // Update other properties
        cluster.timestamp = Math.max(cluster.timestamp, report.timestamp);
        cluster.severity = Math.max(cluster.severity, report.severity);
        
        // Use the summary of the highest severity report, or keep current
        if (report.severity >= cluster.severity) {
          cluster.summary = report.summary;
        }

        merged = true;
        break;
      }
    }

    if (!merged) {
      // Create new cluster
      clusters.push({
        id: report.id,
        category: report.category,
        severity: report.severity,
        location: { ...report.location },
        reports: [report],
        timestamp: report.timestamp,
        summary: report.summary
      });
    }
  }

  // Return clusters sorted by latest timestamp first
  return clusters.sort((a, b) => b.timestamp - a.timestamp);
};
