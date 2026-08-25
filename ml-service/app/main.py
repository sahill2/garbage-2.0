# pyrefly: ignore [missing-import]
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from app.schemas import PredictionRequest, PredictionResponse, RouteOptimizationRequest, RouteOptimizationResponse
from app.ml_model import model_instance
from app.route_optimizer import optimize_routes

app = FastAPI(
    title="EcoRoute AI — ML & Route Optimization Microservice",
    description="Provides Random Forest hotspot predictions and OR-Tools VRP route optimization.",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "ml-service",
        "mlModelTrained": model_instance.is_trained
    }

@app.post("/predict", response_model=PredictionResponse)
def predict_waste_hotspot(req: PredictionRequest):
    try:
        res = model_instance.predict(
            day_of_week=req.dayOfWeek,
            population=req.population,
            historical_waste=req.historicalWaste,
            recent_reports=req.recentReports,
            collection_freq=req.collectionFrequency or 2
        )
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction error: {str(e)}")

@app.post("/optimize-route", response_model=RouteOptimizationResponse)
def optimize_collection_route(req: RouteOptimizationRequest):
    try:
        depot = req.depot.model_dump()
        vehicles = [v.model_dump() for v in req.vehicles]
        points = [p.model_dump() for p in req.collectionPoints]
        
        res = optimize_routes(depot, vehicles, points)
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Route optimization error: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
