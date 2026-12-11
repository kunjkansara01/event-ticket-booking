import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AnimatePresence } from "motion/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { Modal } from "./Modal.js";

/** Finding 16: an aria-modal dialog must take focus, keep it, and give it back. */
function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open dialog</button>
      <AnimatePresence>
        {open && (
          <Modal title="Book tickets" onClose={() => setOpen(false)}>
            <input aria-label="Ticket count" />
            <button>Confirm</button>
          </Modal>
        )}
      </AnimatePresence>
    </>
  );
}

const open = async () => {
  await userEvent.click(screen.getByRole("button", { name: "Open dialog" }));
  return screen.findByRole("dialog");
};

describe("Modal focus management", () => {
  it("moves focus into the dialog when it opens", async () => {
    render(<Harness />);
    const dialog = await open();
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
  });

  it("keeps Tab and Shift+Tab inside the dialog", async () => {
    render(<Harness />);
    const dialog = await open();
    const close = screen.getByRole("button", { name: "Close" });
    const confirm = screen.getByRole("button", { name: "Confirm" });

    confirm.focus();
    await userEvent.tab();
    expect(close).toHaveFocus();

    await userEvent.tab({ shift: true });
    expect(confirm).toHaveFocus();

    for (let i = 0; i < 6; i++) {
      await userEvent.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
  });

  it("returns focus to the element that opened it", async () => {
    render(<Harness />);
    await open();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByRole("button", { name: "Open dialog" })).toHaveFocus());
  });
});
