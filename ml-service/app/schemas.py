from pydantic import BaseModel, Field
from typing import List, Optional

class PredictionRequest(BaseModel):
    zoneId: str = Field(..., example="ZONE-04")
    dayOfWeek: int = Field(..., ge=0, le=6, example=5)
    population: int = Field(..., example=12000)
    historicalWaste: float = Field(..., example=350.0)
    recentReports: int = Field(..., example=17)
    collectionFrequency: Optional[int] = Field(2, example=2)

class PredictionResponse(BaseModel):
    predictedWasteKg: float
    hotspotProbability: float
    riskLevel: str
    isMLModel: bool = True

class Depot(BaseModel):
    latitude: float
    longitude: float

class VehicleInput(BaseModel):
    vehicleId: str
    capacityKg: float
    currentLatitude: float
    currentLongitude: float

class CollectionPointInput(BaseModel):
    reportId: Optional[str] = None
    zoneId: Optional[str] = None
    latitude: float
    longitude: float
    demandKg: float
    priority: int = 1
    address: str = ""

class RouteOptimizationRequest(BaseModel):
    depot: Depot
    vehicles: List[VehicleInput]
    collectionPoints: List[CollectionPointInput]

class RouteStopOutput(BaseModel):
    stopId: str
    reportId: Optional[str] = None
    zoneId: Optional[str] = None
    latitude: float
    longitude: float
    address: str
    estimatedWasteKg: float
    sequence: int
    status: str = "PENDING"

class VehicleRouteOutput(BaseModel):
    vehicleId: str
    stops: List[RouteStopOutput]
    totalDistanceKm: float
    estimatedDurationMins: float
    totalWasteCollectedKg: float

class RouteOptimizationResponse(BaseModel):
    routes: List[VehicleRouteOutput]
    unoptimizedDistanceKm: float
    optimizedDistanceKm: float
    distanceSavedPercent: float
    isFallback: bool = False
