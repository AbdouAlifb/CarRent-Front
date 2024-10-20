export const userBookingsData = {
  getData() {
    return [
      {
        bookingId: "#1001",
        carName: "Ferrari 458 MM Speciale",
        deliveryStatus: "Delivery",
        rentalType: "Hourly",
        pickupDeliveryLocation1: "45, Avenue ,Mark Street,",
        pickupDeliveryLocation2: "USA 15 Sep 2023, 09:30 AM",
        dropoffLocation1: "21, Avenue, Windham,",
        dropoffLocation2: "USA 15 Sep 2023, 11:30 AM",
        bookedOn: "15 Sep 2023, 09:00 AM",
        total: "$300",
        status: "Upcoming",
        img: "assets/img/cars/car-04.jpg",
      },
      
      
    ];
  },

  getUserBookingsSmall() {
    return Promise.resolve(this.getData().slice(0, 10));
  },

  getUserBookingsMedium() {
    return Promise.resolve(this.getData().slice(0, 50));
  },

  getUserBookingsLarge() {
    return Promise.resolve(this.getData().slice(0, 200));
  },

  getUserBookingsXLarge() {
    return Promise.resolve(this.getData());
  },

};
