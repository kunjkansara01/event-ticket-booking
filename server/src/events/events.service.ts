import { bookingsRepo } from "../bookings/bookings.repo.js";
import { withTransaction } from "../db/pool.js";
import { ConflictError, NotFoundError, isUniqueViolation } from "../errors.js";
import {
  eventsRepo,
  toEventDto,
  type EventDto,
  type NewEvent,
  type SearchFilters
} from "./events.repo.js";

const codeTaken = () =>
  new ConflictError("EVENT_CODE_TAKEN", "An event with this code already exists");

/** The pre-checks answer the common case; the UNIQUE index settles races between them. */
const rethrowCodeTaken = (err: unknown): never => {
  throw isUniqueViolation(err, "events_event_code_key") ? codeTaken() : err;
};

export const eventsService = {
  async create(input: NewEvent): Promise<EventDto> {
    if (await eventsRepo.findByCode(input.eventCode)) throw codeTaken();
    return toEventDto(await eventsRepo.create(input).catch(rethrowCodeTaken));
  },

  async listUpcoming(): Promise<EventDto[]> {
    return (await eventsRepo.listUpcoming()).map(toEventDto);
  },

  /** Admin view: upcoming events soonest first, then past events most recent first. */
  async listAll(): Promise<EventDto[]> {
    return (await eventsRepo.listAll()).map(toEventDto);
  },

  async search(filters: SearchFilters): Promise<EventDto[]> {
    return (await eventsRepo.search(filters)).map(toEventDto);
  },

  async update(id: string, patch: Partial<NewEvent>): Promise<EventDto> {
    if (patch.eventCode) {
      const existing = await eventsRepo.findByCode(patch.eventCode);
      if (existing && existing.id !== id) throw codeTaken();
    }
    const updated = await eventsRepo.update(id, patch).catch(rethrowCodeTaken);
    if (!updated) throw new NotFoundError("Event not found");
    return toEventDto(updated);
  },

  async addSeats(id: string, seats: number): Promise<EventDto> {
    const updated = await eventsRepo.addSeats(id, seats);
    if (!updated) throw new NotFoundError("Event not found");
    return toEventDto(updated);
  },

  /**
   * Delete an event nobody holds tickets for. Cancelled bookings go with it (they would
   * point at nothing). The event row is locked first, so a booking cannot land between
   * the check and the delete.
   */
  async delete(id: string): Promise<void> {
    await withTransaction(async (client) => {
      if (!(await eventsRepo.lockForUpdate(client, id))) throw new NotFoundError("Event not found");
      if (await bookingsRepo.hasConfirmedForEvent(client, id)) {
        throw new ConflictError(
          "EVENT_HAS_BOOKINGS",
          "This event has confirmed bookings and cannot be deleted"
        );
      }
      await bookingsRepo.deleteCancelledForEvent(client, id);
      await eventsRepo.delete(client, id);
    });
  }
};
