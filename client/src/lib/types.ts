export type Category = "concert" | "conference" | "sports" | "theatre";

export interface User {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
}

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string;
  price: number;
  seatsAvailable: number;
}

export interface BookingDto {
  id: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: "confirmed" | "cancelled";
  bookedAt: string;
  cancelledAt: string | null;
  event: {
    id: string;
    name: string;
    venue: string;
    category: Category;
    startsAt: string;
  };
}

export const CATEGORIES: Category[] = ["concert", "conference", "sports", "theatre"];
