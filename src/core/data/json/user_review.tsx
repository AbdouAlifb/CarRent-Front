
export const userReviewData = {
    getData() {
      return [
        {
            carName: "Ferrari 458 MM Speciale",
            rentalType: "Hourly",
            deliveryStatus: "Delivery",
            review: "The car arrived early & the rep was courteous and polite.",
            img: "assets/img/cars/car-04.jpg",
            feature:"Delivery",
            rating: "(4.5)"
          },
          
      ];
    },
    getReviewSmall() {
      return Promise.resolve(this.getData().slice(0, 10));
    },
    getReviewMedium() {
      return Promise.resolve(this.getData().slice(0, 50));
    },
    getReviewLarge() {
      return Promise.resolve(this.getData().slice(0, 200));
    },
    getReviewXLarge() {
      return Promise.resolve(this.getData());
    },
  };
  