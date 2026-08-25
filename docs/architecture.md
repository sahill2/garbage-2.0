# System Architecture: EcoRoute AI (PSID 8-L)

EcoRoute AI is a multi-tier municipal smart waste management platform featuring real-time vehicle GPS tracking, ML hotspot prediction, Google OR-Tools VRP route optimization, and tri-agent AI decision capabilities.

```
+-----------------------------------------------------------------------+
|                         React + Vite Frontend                         |
|  (Tailwind CSS, Leaflet Maps, Recharts, Socket.IO Client, Lucide)     |
+-----------------------------------+-----------------------------------+
                                    |
                    REST API (HTTP) | WebSockets (Socket.IO)
                                    v
+-----------------------------------------------------------------------+
|                    Node.js + Express + TS Backend                     |
|  - JWT Authentication & Role-Based Access Control                     |
|  - Tri-Agent Decision Engine (Agents 1, 2 & 3)                        |
|  - Telemetry Receiver & GPS Simulation Engine                         |
|  - Built-in In-Memory DB Fallback & Mongoose ORM                      |
+-------------------+-----------------------------------+---------------+
                    |                                   |
    MongoDB Storage |                                   | REST API (HTTP)
                    v                                   v
+-------------------+---------------+   +---------------+---------------+
| MongoDB Database                  |   | Python FastAPI ML Microservice|
| - Users, Reports, Vehicles,       |   | - Random Forest Hotspot Model |
|   Zones, Routes, Waste Records    |   | - Google OR-Tools VRP Solver  |
+-----------------------------------+   +-------------------------------+
```

## Core Workflows

1. **Citizen Reporting & Geo Capture**:
   - Geolocation API captures `latitude` & `longitude`.
   - Leaflet interactive pin picker allows fine-tuning.
   - Waste Analysis Agent computes priority score (1-100) & classifies complaint.
   - Spatial duplicate detection flags nearby complaints (< 150m) in last 24h.

2. **ML Hotspot Prediction**:
   - Random Forest Regressor & Classifier predicts 24h waste generation & hotspot probability.
   - Evaluated based on historical waste baseline, recent report frequency, population density, and weekday/weekend factor.

3. **Google OR-Tools Route Optimization**:
   - Formulates Vehicle Routing Problem (VRP) with capacity constraints & demand points.
   - Calculates unoptimized vs optimized distance matrix and percentage savings.
   - Falls back to Nearest Neighbor VRP algorithm (`"Prototype Optimization Mode"`) if microservice is offline.

4. **Real-Time GPS Fleet Simulation**:
   - Socket.IO server streams live vehicle coordinates every 2.5 seconds.
   - Vehicles travel along route polylines. Upon reaching collection stops, auto-resolves reports and updates driver load.
