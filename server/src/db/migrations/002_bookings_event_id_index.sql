-- Deleting an event checks its bookings, and listings join on bookings.event_id.
CREATE INDEX IF NOT EXISTS idx_bookings_event_id ON bookings (event_id);
