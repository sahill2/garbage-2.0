import { Request, Response } from 'express';
import { startCitySimulation, stopCitySimulation, triggerZone04Scenario, isSimulationActive } from '../services/simulationEngine';

export const startSimulationHandler = (req: Request, res: Response) => {
  startCitySimulation();
  return res.json({ success: true, isSimulationActive: true, message: 'City simulation engine started.' });
};

export const stopSimulationHandler = (req: Request, res: Response) => {
  stopCitySimulation();
  return res.json({ success: true, isSimulationActive: false, message: 'City simulation engine paused.' });
};

export const getSimulationStatusHandler = (req: Request, res: Response) => {
  return res.json({ success: true, isSimulationActive });
};

export const triggerZone04Handler = async (req: Request, res: Response) => {
  try {
    const result = await triggerZone04Scenario();
    return res.json(result);
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message || 'Failed to trigger Zone 04 scenario' });
  }
};
