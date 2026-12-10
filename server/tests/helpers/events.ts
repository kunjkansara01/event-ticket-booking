/** Valid event payload factory; override any field per test. */
let codeCounter = 0;

export function eventPayload(overrides: Record<string, unknown> = {}) {
  codeCounter += 1;
  return {
    eventCode: `EVT-${codeCounter}-${Date.now()}`,
    name: "Midnight Synthwave Live",
    venue: "Aurora Arena, Mumbai",
    category: "concert",
    startsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    price: 1499.5,
    seatsAvailable: 100,
    ...overrides
  };
}

export function pastEventPayload(overrides: Record<string, unknown> = {}) {
  return eventPayload({
    startsAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    ...overrides
  });
}
