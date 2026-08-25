# EcoRoute AI — Smart Waste Management & Citizen Reporting Platform

**Problem Statement ID:** 8-L  
**Title:** Smart Waste Management and Citizen Reporting Platform  
**Target City:** Ahmedabad Municipal Corporation Demo Dataset

EcoRoute AI is a robust, production-style municipal smart waste management platform built for the Smart India Hackathon. It integrates citizen complaint reporting with GPS tracking, Random Forest machine learning for waste hotspot prediction, Google OR-Tools Vehicle Routing Problem (VRP) fleet route optimization, real-time GPS telemetry, and an autonomous tri-agent decision engine.

---

## 🌟 Key Capabilities & User Roles

### 1. Citizen Reporting Portal (`/citizen`)
- **Browser Geolocation API**: 1-click GPS pin detection + Leaflet click-to-move manual pin placement.
- **Waste Categorization**: Plastic, Household, Organic, Construction, E-Waste, Medical, Mixed, Other.
- **Severity & AI Triage**: Low, Medium, High, Critical with automated 0–100 priority score calculation.
- **Live Complaint Resolution Tracker**: 5-step visual timeline (`Submitted` → `Assessed` → `Vehicle Dispatched` → `Collection In Progress` → `Cleaned & Resolved`).
- **Community Feed & Filters**: Real-time filtering by category and status.

### 2. Municipal Command Center (`/admin`)
- **Interactive Operations Map**: Live tracking of fleet vehicles, hotspot risk circles (color-coded by severity), collection route polylines, and report markers.
- **Real-Time Municipal KPIs**: Total reports, pending triage, active fleet, predicted hotspots, distance saved (km), and VRP efficiency boost (%).
- **Intelligent Dispatch Recommender**: Scores available vehicles on proximity, remaining payload capacity, and availability; presents ranked feasible candidates with 1-click accept or manual override.
- **1-Click Google OR-Tools VRP Optimizer**: Computes multi-vehicle collection sequences with capacity constraints and displays distance saved vs unoptimized routing.
- **Tri-Agent AI Decision Engine**:
  - *Agent 1 (Waste Classifier)*: Category & public health hazard prioritization.
  - *Agent 2 (Hotspot Intelligence)*: 24-hour waste surge forecasting.
  - *Agent 3 (Vehicle Dispatch)*: Feasibility scoring and load balancing.

### 3. Fleet Driver Navigation Console (`/driver`)
- **Assigned Route Navigation**: Real-time turn-by-turn sequence of collection stops.
- **Vehicle Telemetry Gauges**: Live bin payload load bar, route stops progress gauge, and fuel indicator.
- **One-Tap Verification**: `[MARK COLLECTION COMPLETE]` to verify pickup and update report status to `RESOLVED` in real time, plus `[SKIP STOP]` for roadblocks.

### 4. Fleet Management (`/vehicles`) & Analytics (`/analytics`)
- **Fleet Table**: Capacity, current load, fuel, status, and driver assignments.
- **Visual Analytics**: Interactive Recharts graphs for generation trends (actual vs predicted), category breakdown, and municipal zone density comparisons.

---

## 🔐 Demo Credentials (JWT Auth & Role-Based Access)

| Role | Email | Default Password | Portal Route |
| :--- | :--- | :--- | :--- |
| **Municipal Admin** | `admin@ecoroute.gov.in` | `password123` | `/admin` |
| **Citizen** | `citizen1@gmail.com` | `password123` | `/citizen` |
| **Fleet Driver** | `driver1@ecoroute.gov.in` | `password123` | `/driver` |

*Note: The login page includes 1-click demo login buttons that authenticate against the real backend API.*

---

## 🏗️ System Architecture

```
                                    +-----------------------------------------+
                                    |         React 18 + Vite Frontend        |
                                    |  (Tailwind CSS, Leaflet, Recharts,      |
                                    |   Socket.IO Client, Lucide Icons)       |
                                    +--------------------+--------------------+
                                                         |
                                             HTTP / REST | Socket.IO (WebSockets)
                                                         v
                                    +-----------------------------------------+
                                    |       Node.js + Express TS Backend      |
                                    |  (JWT Auth, Mongoose, Socket Server,    |
                                    |   Agent Controller, In-Memory Fallback) |
                                    +------------+--------------------+-------+
                                                 |                    |
                                     Mongoose /  |        HTTP / REST |
                                     MongoDB     v                    v
                             +-------------------+---+    +-----------+-----------+
                             | MongoDB Database      |    | Python FastAPI ML     |
                             | (Reports, Vehicles,   |    | & Route Optimizer     |
                             |  Zones, Routes, Users)|    | (Scikit-Learn,        |
                             +-----------------------+    |  OR-Tools, Pandas)    |
                                                          +-----------------------+
```

---

## 🚀 Setup & Execution Guide

### Prerequisites
- Node.js v18+ and npm
- Python 3.10+
- (Optional) MongoDB server (an in-memory store automatically activates if MongoDB is offline for zero-configuration portability).

### 1. Run Backend Server
```bash
cd backend
npm install
npm run dev
```
*Runs on `http://localhost:5000`.*

### 2. Run Python ML & OR-Tools Service
```bash
cd ml-service
pip install -r requirements.txt
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
*Runs on `http://localhost:8000`.*

### 3. Run Frontend Application
```bash
cd frontend
npm install
npm run dev
```
*Runs on `http://localhost:3000`.*

---

## 🎯 20-Step End-to-End Demo Workflow

1. Open `http://localhost:3000` → Landing Page with architecture & metrics.
2. Click **"Report Waste Complaint"** or navigate to `/login`.
3. Log in as **Citizen** (`citizen1@gmail.com` / `password123` or 1-Click Demo Login).
4. Click **"Use My GPS Location"** or select a point on the map.
5. Choose waste category `PLASTIC`, severity `CRITICAL`, enter description, and submit.
6. Observe instant AI priority calculation (e.g. `92/100`) and the newly created report in the **Live Resolution Tracker** at `PENDING`.
7. Switch user to **Municipal Admin** from the navbar dropdown.
8. View the Command Center with live map, KPI counters, and Tri-Agent AI reasoning panel.
9. Locate the newly created complaint in the **Triage Queue** table.
10. Click **"Recommend Vehicle"** on the report.
11. Review the AI Recommended Truck (distance, remaining capacity, feasibility status).
12. Click **"Confirm Dispatch"** → report status transitions to `ASSIGNED`.
13. Click **"RUN OR-TOOLS ROUTE OPTIMIZER"** button on the top right.
14. Observe optimized collection route polylines and distance saved metrics (`+30.9%`).
15. Click **"TRIGGER ZONE 04 SCENARIO"** to test a simulated real-time emergency surge.
16. Switch user to **Fleet Driver** (`driver1@ecoroute.gov.in`).
17. Open the Driver Navigation Console → view vehicle load bar, fuel level, and assigned stops.
18. Click **"MARK COLLECTION COMPLETE"** on the active stop.
19. Switch back to **Citizen** → observe the complaint in the Resolution Tracker updated to `RESOLVED`!
20. Open **Analytics** (`/analytics`) to see updated historical vs predicted charts and category distribution.
