@startuml ClassDiagram_RuteKunjungan

skinparam classAttributeIconType 1
skinparam shadowing false
skinparam classFontSize 12

' === PACKAGES ===
package "Data Models (Prisma Schema)" {
    class User {
        + id: String <<UUID>>
        + fullName: String
        + email: String
        + passwordHash: String
        + fuelConsumption: Float
        + fuelType: String
        + fuelPrice: Float
        + createdAt: DateTime
    }

    class Address {
        + id: String <<UUID>>
        + userId: String
        + locationName: String
        + category: String
        + fullAddress: String
        + latitude: Float
        + longitude: Float
    }

    class Customer {
        + id: String <<UUID>>
        + userId: String
        + name: String
        + fullAddress: String
        + phone: String?
        + notes: String?
        + latitude: Float
        + longitude: Float
        + createdAt: DateTime
    }

    class VisitPlan {
        + id: String <<UUID>>
        + userId: String
        + planCode: String
        + planDate: Date
        + startDepartureTime: Time
        + totalDistance: Float
        + totalDuration: Int
        + estimatedFuel: Float
        + estimatedCost: Float
        + startLocationName: String
        + startFullAddress: String
        + startLat: Float
        + startLng: Float
        + endLocationName: String
        + endFullAddress: String
        + endLat: Float
        + endLng: Float
        + createdAt: DateTime
    }

    class PlanItem {
        + id: String <<UUID>>
        + planId: String
        + orderIndex: Int
        + customerId: String?
        + snapshotName: String
        + snapshotAddress: String
        + latitude: Float
        + longitude: Float
        + estimatedArrival: Time
        + distanceFromPrev: Float
        + durationFromPrev: Int
    }
}

User "1" -- "0..*" Address : has >
User "1" -- "0..*" Customer : manages >
User "1" -- "0..*" VisitPlan : creates >
VisitPlan "1" -- "1..*" PlanItem : consists of >
Customer "0..1" <-- PlanItem : references (Nullable) >

package "Service Layer (Server Actions)" {
    class AuthAction {
        + register(data: RegisterDTO): AuthResponse
        + login(email: String, pass: String): AuthResponse
        + logout(): void
    }
    
    class CustomerAction {
        + getCustomers(userId: String): Customer[]
        + createCustomer(data: CustomerDTO): Customer
        + updateCustomer(id: String, data: CustomerDTO): Customer
        + deleteCustomer(id: String): void
    }

    class RouteAction {
        + optimizeRoute(payload: RoutePayload): OptimizeResult
        + saveVisitPlan(data: PlanDTO): VisitPlan
        + getVisitHistory(userId: String): VisitPlan[]
    }
}

package "Algorithm & Integration" {
    class ACOEngine <<Functional>> {
        + optimize(nodes: Node[], matrix: DistanceMatrix, params: ACOParams): ACOResult
        - calculateProbabilities(): ProbabilityMatrix
        - updatePheromones(): PheromoneMatrix
        - findBestRoute(): Route
    }
    
    class OSRMService {
        + getDistanceMatrix(coords: Coordinate[]): DistanceMatrix
        + reverseGeocode(lat: Float, lng: Float): String
    }

    class HaversineCalculator <<Fallback>> {
        + calculateDistance(lat1: Float, lng1: Float, lat2: Float, lng2: Float): Float
        + calculateMatrix(coords: Coordinate[]): DistanceMatrix
    }
}

' Relationships between Services and Models/Data
RouteAction ..> ACOEngine : uses
RouteAction ..> OSRMService : uses
ACOEngine ..> HaversineCalculator : fallback uses
CustomerAction ..> Customer : persists
RouteAction ..> VisitPlan : persists

note left of ACOEngine
  **Paradigma Fungsional**
  ACO diimplementasikan sebagai
  pure functions (stateless).
  Input: Koordinat & Matriks Jarak
  Output: Rute Optimal
end note

note right of PlanItem
  **Konsep Snapshotting**
  customerId bersifat Nullable.
  Jika null, gunakan snapshotName &
  snapshotAddress untuk menampilkan
  data riwayat yang tidak rusak.
end note

@enduml