import type { EventDto } from "./types.js";

export const hasStarted = (event: Pick<EventDto, "startsAt">, now = new Date()) =>
  new Date(event.startsAt).getTime() <= now.getTime();

export const isSoldOut = (event: Pick<EventDto, "seatsAvailable">) =>
  event.seatsAvailable <= 0;

/** Price of `tickets` tickets, rounded to whole paise (2 decimal places). */
export const totalPrice = (price: number, tickets: number) =>
  Math.round(price * tickets * 100) / 100;
