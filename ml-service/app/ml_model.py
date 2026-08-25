import os
import math
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor, RandomForestClassifier

class WastePredictionModel:
    def __init__(self):
        self.regressor = RandomForestRegressor(n_estimators=50, random_state=42)
        self.classifier = RandomForestClassifier(n_estimators=50, random_state=42)
        self.is_trained = False
        self._train_initial_model()

    def _generate_synthetic_training_data(self, samples=2000):
        np.random.seed(42)
        days = np.random.randint(0, 7, size=samples)
        populations = np.random.randint(2000, 50000, size=samples)
        hist_wastes = populations * np.random.uniform(0.015, 0.04, size=samples)
        recent_reports = np.random.poisson(lam=5 + (populations / 5000), size=samples)
        freqs = np.random.choice([1, 2, 3, 7], size=samples)

        # Target 1: actual waste generated (kg)
        weekend_boost = np.where((days == 5) | (days == 6), 1.25, 1.0)
        report_factor = 1.0 + (recent_reports * 0.03)
        actual_waste = hist_wastes * weekend_boost * report_factor + np.random.normal(0, 20, size=samples)
        actual_waste = np.maximum(actual_waste, 20.0)

        # Target 2: hotspot indicator (1 if ratio > threshold)
        ratios = actual_waste / (hist_wastes + 1e-5)
        is_hotspot = (ratios > 1.2).astype(int)

        X = pd.DataFrame({
            'dayOfWeek': days,
            'population': populations,
            'historicalWaste': hist_wastes,
            'recentReports': recent_reports,
            'collectionFrequency': freqs
        })

        return X, actual_waste, is_hotspot

    def _train_initial_model(self):
        try:
            X, y_waste, y_hotspot = self._generate_synthetic_training_data()
            self.regressor.fit(X, y_waste)
            self.classifier.fit(X, y_hotspot)
            self.is_trained = True
            print("[ML Service] Trained Random Forest model on 2000 synthetic records successfully.")
        except Exception as e:
            print(f"[ML Service] Training error: {e}")
            self.is_trained = False

    def predict(self, day_of_week: int, population: int, historical_waste: float, recent_reports: int, collection_freq: int = 2):
        if not self.is_trained:
            # Fallback deterministic math
            multiplier = 1.2 if day_of_week in [5, 6] else 1.0
            predicted_waste = historical_waste * multiplier * (1 + recent_reports * 0.02)
            prob = min(0.99, max(0.05, 0.2 + (recent_reports * 0.04)))
        else:
            X_input = pd.DataFrame([{
                'dayOfWeek': day_of_week,
                'population': population,
                'historicalWaste': historical_waste,
                'recentReports': recent_reports,
                'collectionFrequency': collection_freq
            }])
            predicted_waste = float(self.regressor.predict(X_input)[0])
            prob = float(self.classifier.predict_proba(X_input)[0][1])

        # Assign risk level
        if prob >= 0.75 or predicted_waste > historical_waste * 1.35:
            risk_level = "CRITICAL"
        elif prob >= 0.50 or predicted_waste > historical_waste * 1.15:
            risk_level = "HIGH"
        elif prob >= 0.25:
            risk_level = "MEDIUM"
        else:
            risk_level = "LOW"

        return {
            "predictedWasteKg": round(predicted_waste, 2),
            "hotspotProbability": round(prob, 2),
            "riskLevel": risk_level,
            "isMLModel": self.is_trained
        }

model_instance = WastePredictionModel()
