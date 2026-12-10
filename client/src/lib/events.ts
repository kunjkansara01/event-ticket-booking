import type { EventDto } from "./types.js";

export const hasStarted = (event: Pick<EventDto, "startsAt">, now = new Date()) =>
  new Date(event.startsAt).getTime() <= now.getTime();

export const isSoldOut = (event: Pick<EventDto, "seatsAvailable">) =>
  event.seatsAvailable <= 0;

export const canBook = (
  event: Pick<EventDto, "startsAt" | "seatsAvailable">,
  now = new Date()
) => !hasStarted(event, now) && !isSoldOut(event);

/** Price of `tickets` tickets, kept in cents-free rupee math. */
export const totalPrice = (price: number, tickets: number) =>
  Math.round(price * tickets * 100) / 100;
