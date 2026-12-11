// PRACTICE — mocks, spies, and fake timers.
//
// Everything here tests src/terminal.js through FAKE terminals, exactly
// like test/terminal.mock.demo.test.js shows. Build the fake FIRST,
// decide the expected calls, then assert. Run: npm run practice

import { describe, expect, it, vi } from "vitest";

import { PaymentError } from "../../src/errors.js";
import { runCardCheckout, runCardRefund } from "../../src/terminal.js";

const okTerminal = () => ({
  charge: vi.fn(async () => ({ status: "approved", authCode: "AUTHX" })),
});
const instant = async () => {};

describe("refund validation (write the fakes yourself)", () => {
  it.todo("empty authCode throws PaymentError, refund never called");
  // TODO: const terminal = { refund: vi.fn() };
  //   await expect(runCardRefund({ authCode: "", amountCents: 500, terminal }))
  //     .rejects.toThrow(PaymentError);
  //   expect(terminal.refund).not.toHaveBeenCalled();   // fail-fast proof

  it.todo("non-integer / zero / negative amountCents are refused");
  // TODO: it.each([[0], [-1], [10.5], [NaN], ["500"]]) — the terminal stays quiet.
});

describe("refund retry behavior", () => {
  it.todo("timeout once then approved -> attempts 2, one backoff wait");
  // TODO: mockRejectedValueOnce + mockResolvedValue; assert sleep(200).

  it.todo("declined refund does not retry");

  it.todo("3 retries exhausted -> unreachable with the LAST error message");
  // TODO: chain THREE different rejection messages.
  //   Assert .error === "the last one" — did you know mock.calls order matters?
});

describe("backoff schedule — it.each the retries", () => {
  it.each([
    // [retries, expected sleep calls (ms)]
    [1, []],
    [2, [200]],
    // TODO: add rows for 3 and 4 — the pattern is 200, 400, 800...
  ])("retries=%i waits %j", async (retries, expected) => {
    // TODO: all-timeout terminal + sleep spy; assert the exact array:
    //   expect(sleep.mock.calls.map(([ms]) => ms)).toEqual(expected);
    // Delete this guard once the table above has your rows and real body:
    if (retries > 2) return;
  });

  it.todo("custom backoffMs scales the schedule");
  // TODO: backoffMs: 50, retries: 3 -> waits [50, 100].
});

describe("terminal contract violations", () => {
  it.todo("charge resolving undefined is reported as malformed, attempts 1");
  it.todo("charge resolving { } (no status) is malformed");
  it.todo("charge returning a promise that never rejects but hangs? no — instead: " +
          "charge throwing a NON-Error value still counts as unreachable");
  // TODO: mockRejectedValueOnce("plain string") — attemptLoop catches anything.
});

describe("fake timers (the hard-mode version)", () => {
  it.todo("drive REAL defaultSleep with vi.useFakeTimers()", async () => {
    // The demo passed sleep: noSleep. This stub does it without injection:
    //
    //   vi.useFakeTimers();
    //   const p = runCardCheckout({ totalCents: 500, terminal, retries: 3,
    //                               backoffMs: 200 });   // no sleep override!
    //   await vi.advanceTimersByTimeAsync(200);          // first backoff
    //   const out = await p;
    //   vi.useRealTimers();
    //
    // Assert out.ok === false and that the promise was still pending before
    // advancing time. Why can forgetting useRealTimers() break OTHER files?
  });
});

describe("spying instead of mocking", () => {
  it.todo("spy on an object's charge, keep its behavior, assert it ran");
  // TODO: const terminal = { charge: async (a) => ({ status: "approved", authCode: `A${a}` }) };
  //   const spy = vi.spyOn(terminal, "charge");
  //   ... checkout ... expect(out.authCode).toBe("A500"); expect(spy).toHaveBeenCalledTimes(1);
  //   expect(spy.mock.results[0].value).resolves... (await it!)

  it.todo("spy Math.random to force FlakyCardTerminal to approve, then RESTORE it");
  // TODO: import FlakyCardTerminal; mockReturnValue(0.9); remember mockRestore
  //   in a finally block — leaked fakes poison the whole suite.
});
