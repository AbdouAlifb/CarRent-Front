// types.ts
export interface Car {
    _id: string;
    name: string;
    images: string[];
  }
  
  export interface Rating {
    _id: string;
    carId: Car;
    clientId: string;
    service: number;
    carCondition: number;
    valueForMoney: number;
    carPerformance: number;
    cleanliness: number;
    averageRating: number;
    comment: string;
    createdAt: string;
  }
  