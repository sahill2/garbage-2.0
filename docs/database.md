# Database Schema Documentation: EcoRoute AI

## Models & Schemas

### 1. User
- `_id`: String (Unique ObjectId/String)
- `name`: String
- `email`: String (Unique)
- `passwordHash`: String (Bcrypt)
- `role`: Enum (`CITIZEN`, `ADMIN`, `DRIVER`, `SUPERVISOR`)
- `phone`: String
- `assignedVehicleId`: String (Optional)
- `createdAt`: Date

### 2. WasteReport
- `reportId`: String (e.g. `WR-1024`, Unique Index)
- `citizenId`: String (Index)
- `category`: Enum (`HOUSEHOLD`, `PLASTIC`, `CONSTRUCTION`, `ORGANIC`, `E_WASTE`, `MEDICAL`, `MIXED`, `OTHER`)
- `severity`: Enum (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`)
- `description`: String
- `latitude`: Number (Index)
- `longitude`: Number (Index)
- `address`: String
- `status`: Enum (`PENDING`, `VERIFIED`, `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, `REJECTED`)
- `estimatedWasteAmount`: Number (kg)
- `priorityScore`: Number (0-100)
- `AIClassification`: Object
- `assignedVehicleId`: String
- `assignedDriverId`: String
- `reportedAt`: Date

### 3. Vehicle
- `vehicleId`: String (e.g. `TRUCK-03`, Unique Index)
- `registrationNumber`: String
- `driverId`: String
- `driverName`: String
- `vehicleType`: Enum (`MINI_TRUCK`, `COMPACTOR`, `TIPPER`, `OTHER`)
- `capacityKg`: Number
- `currentLoadKg`: Number
- `currentLatitude`: Number
- `currentLongitude`: Number
- `status`: Enum (`AVAILABLE`, `COLLECTING`, `RETURNING`, `MAINTENANCE`, `OFFLINE`)
- `fuelLevel`: Number (0-100)
- `currentRouteId`: String
- `lastUpdated`: Date

### 4. Zone
- `zoneId`: String (e.g. `ZONE-04`, Unique Index)
- `name`: String
- `centerLat`: Number
- `centerLng`: Number
- `populationDensity`: Number
- `historicalWasteAvg`: Number (kg/day)
- `currentRiskLevel`: Enum (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`)
- `hotspotProbability`: Number (0.0 to 1.0)
- `recentReportCount`: Number

### 5. CollectionRoute
- `routeId`: String (e.g. `RT-8842`, Unique Index)
- `vehicleId`: String
- `stops`: Array of Stop Objects (latitude, longitude, sequence, status, estimatedWasteKg)
- `depotLat`: Number
- `depotLng`: Number
- `totalDistanceKm`: Number
- `optimizedDistanceKm`: Number
- `distanceSavedPercent`: Number
- `estimatedTimeMins`: Number
- `status`: Enum (`PLANNED`, `ACTIVE`, `COMPLETED`)
- `isFallbackOptimization`: Boolean
