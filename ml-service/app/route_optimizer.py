import math
from typing import List, Dict, Any

def haversine_distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371.0 # Earth radius in km
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2.0)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2.0)**2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return R * c

def solve_vrp_ortools(depot: Dict[str, float], vehicles: List[Dict[str, Any]], points: List[Dict[str, Any]]) -> Dict[str, Any]:
    try:
        # pyrefly: ignore [missing-import]
        from ortools.constraint_solver import routing_enums_pb2
        # pyrefly: ignore [missing-import]
        from ortools.constraint_solver import pywrapcp

        if not points or not vehicles:
            return None

        locations = [(depot['latitude'], depot['longitude'])] + [(p['latitude'], p['longitude']) for p in points]
        num_locations = len(locations)
        num_vehicles = len(vehicles)

        # Distance Matrix in meters
        distance_matrix = []
        for i in range(num_locations):
            row = []
            for j in range(num_locations):
                dist = haversine_distance_km(locations[i][0], locations[i][1], locations[j][0], locations[j][1]) * 1000.0
                row.append(int(dist))
            distance_matrix.append(row)

        demands = [0] + [int(p['demandKg']) for p in points]
        vehicle_capacities = [int(v['capacityKg']) for v in vehicles]

        manager = pywrapcp.RoutingIndexManager(num_locations, num_vehicles, 0)
        routing = pywrapcp.RoutingModel(manager)

        def distance_callback(from_index, to_index):
            from_node = manager.IndexToNode(from_index)
            to_node = manager.IndexToNode(to_index)
            return distance_matrix[from_node][to_node]

        transit_callback_index = routing.RegisterTransitCallback(distance_callback)
        routing.SetArcCostEvaluatorOfAllVehicles(transit_callback_index)

        def demand_callback(from_index):
            from_node = manager.IndexToNode(from_index)
            return demands[from_node]

        demand_callback_index = routing.RegisterUnaryTransitCallback(demand_callback)
        routing.AddDimensionWithVehicleCapacity(
            demand_callback_index,
            0, # null capacity slack
            vehicle_capacities, # vehicle maximum capacities
            True, # start cumul to zero
            'Capacity'
        )

        search_parameters = pywrapcp.DefaultRoutingSearchParameters()
        search_parameters.first_solution_strategy = (
            routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
        )
        search_parameters.time_limit.seconds = 3

        solution = routing.SolveWithParameters(search_parameters)

        if not solution:
            return None

        # Compute unoptimized distance (naive order)
        unoptimized_dist_m = 0
        curr = 0
        for i in range(1, num_locations):
            unoptimized_dist_m += distance_matrix[curr][i]
            curr = i
        unoptimized_dist_m += distance_matrix[curr][0]
        unoptimized_dist_km = round(unoptimized_dist_m / 1000.0, 2)

        routes_output = []
        total_opt_dist_m = 0

        for v_idx, vehicle in enumerate(vehicles):
            index = routing.Start(v_idx)
            route_stops = []
            v_dist_m = 0
            v_waste = 0
            seq = 1

            while not routing.IsEnd(index):
                node = manager.IndexToNode(index)
                if node != 0: # skip depot in stop list
                    point = points[node - 1]
                    route_stops.append({
                        "stopId": f"STOP-{v_idx+1}-{seq}",
                        "reportId": point.get("reportId"),
                        "zoneId": point.get("zoneId"),
                        "latitude": point["latitude"],
                        "longitude": point["longitude"],
                        "address": point.get("address", f"Point {node}"),
                        "estimatedWasteKg": float(point["demandKg"]),
                        "sequence": seq,
                        "status": "PENDING"
                    })
                    v_waste += point["demandKg"]
                    seq += 1

                previous_index = index
                index = solution.Value(routing.NextVar(index))
                v_dist_m += routing.GetArcCostForVehicle(previous_index, index, v_idx)

            v_dist_km = round(v_dist_m / 1000.0, 2)
            total_opt_dist_m += v_dist_m
            duration_mins = round((v_dist_km / 30.0) * 60 + (len(route_stops) * 8), 1)

            routes_output.append({
                "vehicleId": vehicle["vehicleId"],
                "stops": route_stops,
                "totalDistanceKm": v_dist_km,
                "estimatedDurationMins": duration_mins,
                "totalWasteCollectedKg": v_waste
            })

        optimized_dist_km = round(total_opt_dist_m / 1000.0, 2)
        saved_pct = 0.0
        if unoptimized_dist_km > 0:
            saved_pct = round(max(0.0, ((unoptimized_dist_km - optimized_dist_km) / unoptimized_dist_km) * 100.0), 1)

        return {
            "routes": routes_output,
            "unoptimizedDistanceKm": unoptimized_dist_km,
            "optimizedDistanceKm": optimized_dist_km,
            "distanceSavedPercent": saved_pct,
            "isFallback": False
        }
    except Exception as e:
        print(f"[OR-Tools Error]: {e}, using greedy fallback.")
        return None

def solve_vrp_greedy_fallback(depot: Dict[str, float], vehicles: List[Dict[str, Any]], points: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Prototype Optimization Mode (Greedy Nearest Neighbor with Capacity Constraints)"""
    if not points or not vehicles:
        return {
            "routes": [],
            "unoptimizedDistanceKm": 0,
            "optimizedDistanceKm": 0,
            "distanceSavedPercent": 0,
            "isFallback": True
        }

    unvisited = list(points)

    # Sort points by priority descending
    unvisited.sort(key=lambda p: p.get("priority", 1), reverse=True)

    routes_output = []
    total_opt_dist_km = 0
    unoptimized_dist_km = 0

    # Calculate naive unoptimized distance
    curr_lat, curr_lng = depot["latitude"], depot["longitude"]
    for pt in points:
        unoptimized_dist_km += haversine_distance_km(curr_lat, curr_lng, pt["latitude"], pt["longitude"])
        curr_lat, curr_lng = pt["latitude"], pt["longitude"]
    unoptimized_dist_km += haversine_distance_km(curr_lat, curr_lng, depot["latitude"], depot["longitude"])
    unoptimized_dist_km = round(unoptimized_dist_km, 2)

    for v_idx, vehicle in enumerate(vehicles):
        capacity = vehicle["capacityKg"]
        curr_load = 0
        curr_lat, curr_lng = vehicle["currentLatitude"], vehicle["currentLongitude"]
        v_stops = []
        seq = 1
        v_dist_km = 0

        while unvisited:
            # Find nearest point that fits capacity
            best_idx = -1
            best_dist = float('inf')

            for idx, pt in enumerate(unvisited):
                if curr_load + pt["demandKg"] <= capacity or len(v_stops) == 0:
                    d = haversine_distance_km(curr_lat, curr_lng, pt["latitude"], pt["longitude"])
                    if d < best_dist:
                        best_dist = d
                        best_idx = idx

            if best_idx == -1:
                break

            pt = unvisited.pop(best_idx)
            v_dist_km += best_dist
            curr_lat, curr_lng = pt["latitude"], pt["longitude"]
            curr_load += pt["demandKg"]

            v_stops.append({
                "stopId": f"STOP-{v_idx+1}-{seq}",
                "reportId": pt.get("reportId"),
                "zoneId": pt.get("zoneId"),
                "latitude": pt["latitude"],
                "longitude": pt["longitude"],
                "address": pt.get("address", f"Location {seq}"),
                "estimatedWasteKg": float(pt["demandKg"]),
                "sequence": seq,
                "status": "PENDING"
            })
            seq += 1

        # Add return to depot distance
        if v_stops:
            v_dist_km += haversine_distance_km(curr_lat, curr_lng, depot["latitude"], depot["longitude"])

        v_dist_km = round(v_dist_km, 2)
        total_opt_dist_km += v_dist_km
        duration_mins = round((v_dist_km / 30.0) * 60 + (len(v_stops) * 8), 1)

        routes_output.append({
            "vehicleId": vehicle["vehicleId"],
            "stops": v_stops,
            "totalDistanceKm": v_dist_km,
            "estimatedDurationMins": duration_mins,
            "totalWasteCollectedKg": curr_load
        })

    optimized_dist_km = round(total_opt_dist_km, 2)
    saved_pct = 0.0
    if unoptimized_dist_km > 0:
        saved_pct = round(max(0.0, ((unoptimized_dist_km - optimized_dist_km) / unoptimized_dist_km) * 100.0), 1)

    return {
        "routes": routes_output,
        "unoptimizedDistanceKm": unoptimized_dist_km,
        "optimizedDistanceKm": optimized_dist_km,
        "distanceSavedPercent": saved_pct,
        "isFallback": True
    }

def optimize_routes(depot: Dict[str, float], vehicles: List[Dict[str, Any]], points: List[Dict[str, Any]]) -> Dict[str, Any]:
    res = solve_vrp_ortools(depot, vehicles, points)
    if res is not None:
        return res
    return solve_vrp_greedy_fallback(depot, vehicles, points)
