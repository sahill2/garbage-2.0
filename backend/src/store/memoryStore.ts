import bcrypt from 'bcryptjs';
import { User, WasteReport, Vehicle, Zone, CollectionRoute, AppNotification } from '../types/types';

// Extended user type for memory store that includes passwordHash
export interface MemoryUser extends User {
  passwordHash: string;
}

class MemoryStore {
  users: MemoryUser[] = [];
  reports: WasteReport[] = [];
  vehicles: Vehicle[] = [];
  zones: Zone[] = [];
  routes: CollectionRoute[] = [];
  notifications: AppNotification[] = [];
  historicalRecords: any[] = [];
  isUsingMemory: boolean = false;
  private _initialized: boolean = false;

  async initDefaultData() {
    if (this._initialized) return;
    this._initialized = true;

    // Hash password synchronously for demo users
    const hash = await bcrypt.hash('password123', 10);

    this.users = [
      {
        _id: 'usr-admin-1',
        name: 'Municipal Admin (Ahmedabad)',
        email: 'admin@ecoroute.gov.in',
        passwordHash: hash,
        role: 'ADMIN',
        phone: '+91 98765 43210',
        createdAt: new Date().toISOString()
      },
      {
        _id: 'usr-citizen-1',
        name: 'Aarav Patel',
        email: 'citizen1@gmail.com',
        passwordHash: hash,
        role: 'CITIZEN',
        phone: '+91 98123 45678',
        createdAt: new Date().toISOString()
      },
      {
        _id: 'usr-driver-1',
        name: 'Rajesh Kumar',
        email: 'driver1@ecoroute.gov.in',
        passwordHash: hash,
        role: 'DRIVER',
        phone: '+91 98989 12345',
        assignedVehicleId: 'TRUCK-01',
        createdAt: new Date().toISOString()
      }
    ];
  }
}

export const memoryStore = new MemoryStore();
