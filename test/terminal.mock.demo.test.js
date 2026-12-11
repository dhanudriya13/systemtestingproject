// DEMO — mocking & spies with vi.fn() / vi.spyOn().
//
// The scenario: runCardCheckout() talks to a card terminal, and the REAL
// terminal is random, slow, and error-prone — a nightmare to test directly.
// The fix is dependency injection: tests hand it a fake terminal built
// from vi.fn(), then assert both BEHAVIOR (what was called, with what)
// and STATE (what came back).
//
// Run: npm test -- test/terminal.mock.test.js

import { describe, expect, it, vi } from "vitest";

import { PaymentError } from "../src/errors.js";
import { runCardCheckout, runCardRefund } from "../src/terminal.js";

// --- helpers ---------------------------------------------------------------

/** Fake terminal: every method is a vi.fn() we can script and interrogate. */
function makeFakeTerminal({ charge, refund } = {}) {
  return {
    charge: vi.fn(charge ?? (async () => ({ status: "approved", authCode: "AUTH1" }))),
    refund: vi.fn(refund ?? (async () => ({ status: "approved", authCode: "REF1" }))),
  };
}

/** Instant sleep so backoff tests don't actually wait. */
const noSleep = async () => {};

describe("vi.fn() basics", () => {
  it("a fresh vi.fn() records calls and returns undefined", () => {
    const fn = vi.fn();
    fn(1, "a");
    fn(2, "b");

    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenCalledWith(1, "a");
    expect(fn.mock.calls).toEqual([[1, "a"], [2, "b"]]); // full call log
    expect(fn.mock.results[0].value).toBeUndefined();
  });

  it("mockClear vs mockReset — with a Vitest 4 surprise", () => {
    const fn = vi.fn(() => "original").mockImplementation(() => "override");
    expect(fn()).toBe("override");
    expect(fn).toHaveBeenCalledTimes(1);

    fn.mockClear();                  // wipes call history ONLY
    expect(fn).not.toHaveBeenCalled();
    expect(fn()).toBe("override");   // overrides survive a clear

    fn.mockReset();                  // history gone AND overrides gone...
    expect(fn()).toBe("original");
    // SURPRISE: in Vitest 4, mockReset() restores the constructor impl —
    // it does NOT make the function return undefined (older docs/tutorials
    // claim it does; also true of jest <=29). Expect() the library's truth,
    // not the blog post's. mockRestore() is the one reserved for vi.spyOn.
  });

  it("scripts: Once chains fall through to the final default", async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error("TIMEOUT"))   // call 1
      .mockRejectedValueOnce(new Error("TIMEOUT"))   // call 2
      .mockResolvedValue({ status: "approved" });    // call 3+

    await expect(fn()).rejects.toThrow("TIMEOUT");
    await expect(fn()).rejects.toThrow("TIMEOUT");
    await expect(fn()).resolves.toEqual({ status: "approved" });
    await expect(fn()).resolves.toEqual({ status: "approved" }); // default sticks
  });

  it("mockImplementation gives you stateful fakes", () => {
    let n = 0;
    const counter = vi.fn(async () => ({ status: n++ < 2 ? "declined" : "approved" }));
    expect(counter).toBeInstanceOf(Function);
    return (async () => {
      await expect(counter()).resolves.toEqual({ status: "declined" });
      await expect(counter()).resolves.toEqual({ status: "declined" });
      await expect(counter()).resolves.toEqual({ status: "approved" });
    })();
  });
});

describe("runCardCheckout — the happy path, mocked", () => {
  it("charges the terminal exactly once and passes through the auth code", async () => {
    const terminal = makeFakeTerminal();

    const out = await runCardCheckout({ totalCents: 1064, terminal, sleep: noSleep });

    expect(out).toEqual({ ok: true, authCode: "AUTH1", attempts: 1 });
    expect(terminal.charge).toHaveBeenCalledTimes(1);
    // Behavior assertion: WHAT was called with. Second arg is an options
    // object — use objectContaining when you don't care about every key.
    expect(terminal.charge).toHaveBeenCalledWith(1064, expect.objectContaining({
      idempotencyKey: expect.any(String),
    }));
  });

  it("validates the amount BEFORE touching the terminal", async () => {
    const terminal = makeFakeTerminal();

    await expect(runCardCheckout({ totalCents: 0, terminal, sleep: noSleep }))
      .rejects.toThrow(PaymentError);
    // The test that catches "we charged before validating" bugs:
    expect(terminal.charge).not.toHaveBeenCalled();
  });
});

describe("runCardCheckout — scripted flakiness", () => {
  it("retries timeouts with exponential backoff", async () => {
    const terminal = makeFakeTerminal({
      charge: vi.fn()
        .mockRejectedValueOnce(new Error("TIMEOUT"))
        .mockResolvedValue({ status: "approved", authCode: "AUTH2" }),
    });
    const sleep = vi.fn(noSleep); // still instant, but now we can ASSERT it

    const out = await runCardCheckout({
      totalCents: 500, terminal, sleep, backoffMs: 200,
    });

    expect(out).toEqual({ ok: true, authCode: "AUTH2", attempts: 2 });
    expect(terminal.charge).toHaveBeenCalledTimes(2);
    // The retry waited 200ms once (only the 2nd attempt waits).
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(sleep).toHaveBeenCalledWith(200);
  });

  it("declines do NOT retry — one call, one answer", async () => {
    const terminal = makeFakeTerminal({
      charge: vi.fn(async () => ({ status: "declined", reason: "INSUFFICIENT_FUNDS" })),
    });

    const out = await runCardCheckout({ totalCents: 500, terminal, sleep: noSleep });

    expect(out).toEqual({
      ok: false, reason: "declined", declineCode: "INSUFFICIENT_FUNDS", attempts: 1,
    });
    expect(terminal.charge).toHaveBeenCalledTimes(1); // ← the whole point
  });

  it("gives up after `retries` attempts, reporting unreachable", async () => {
    const terminal = makeFakeTerminal({
      charge: vi.fn(async () => { throw new Error("NETWORK_DOWN"); }),
    });
    const sleep = vi.fn(noSleep);

    const out = await runCardCheckout({
      totalCents: 500, terminal, retries: 3, sleep, backoffMs: 200,
    });

    expect(out).toMatchObject({ ok: false, reason: "unreachable", attempts: 3 });
    expect(terminal.charge).toHaveBeenCalledTimes(3);
    // backoff doubled twice: 200 then 400 — never a 3rd wait (no 4th attempt)
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([200, 400]);
  });

  it("every retry reuses the SAME idempotency key (no double-charge)", async () => {
    const terminal = makeFakeTerminal({
      charge: vi.fn()
        .mockRejectedValueOnce(new Error("TIMEOUT"))
        .mockRejectedValueOnce(new Error("TIMEOUT"))
        .mockResolvedValue({ status: "approved", authCode: "AUTH3" }),
    });

    await runCardCheckout({ totalCents: 500, terminal, sleep: noSleep });

    const keys = terminal.charge.mock.calls.map(([, opts]) => opts.idempotencyKey);
    expect(keys).toHaveLength(3);
    expect(new Set(keys).size).toBe(1); // all three identical
  });

  it("two separate checkouts get DIFFERENT idempotency keys", async () => {
    const terminal = makeFakeTerminal();

    await runCardCheckout({ totalCents: 500, terminal, sleep: noSleep });
    await runCardCheckout({ totalCents: 500, terminal, sleep: noSleep });

    const [k1, k2] = terminal.charge.mock.calls.map(([, opts]) => opts.idempotencyKey);
    expect(k1).not.toBe(k2);
  });

  it("malformed terminal replies are reported, not retried", async () => {
    const terminal = makeFakeTerminal({ charge: vi.fn(async () => "yes") });

    const out = await runCardCheckout({ totalCents: 500, terminal, sleep: noSleep });
    expect(out).toMatchObject({ ok: false, reason: "malformed", attempts: 1 });
  });

  it("retries must be a positive integer", async () => {
    const terminal = makeFakeTerminal();
    await expect(runCardCheckout({ totalCents: 500, terminal, retries: 0, sleep: noSleep }))
      .rejects.toThrow(RangeError);
    expect(terminal.charge).not.toHaveBeenCalled();
  });
});

describe("vi.spyOn — wrap the real thing, watch it work", () => {
  it("spyOn defaults to CALLING THROUGH, then can be overridden", async () => {
    const terminal = new (class Realish {
      async charge() { return { status: "approved", authCode: "REAL" }; }
    })();
    const spy = vi.spyOn(terminal, "charge");

    const out = await runCardCheckout({ totalCents: 500, terminal, sleep: noSleep });
    expect(out.authCode).toBe("REAL");   // real implementation still ran
    expect(spy).toHaveBeenCalledTimes(1); // but we saw it happen

    spy.mockResolvedValue({ status: "approved", authCode: "FAKE" }); // override
    const out2 = await runCardCheckout({ totalCents: 500, terminal, sleep: noSleep });
    expect(out2.authCode).toBe("FAKE");

    spy.mockRestore(); // undo — critical hygiene when spying on shared objects
    const out3 = await runCardCheckout({ totalCents: 500, terminal, sleep: noSleep });
    expect(out3.authCode).toBe("REAL");
  });

  it("spy can fake Math.random to tame a flaky real terminal", async () => {
    // The REAL terminal declines below 0.25, timeouts below 0.10.
    // Rather than hope, we script the randomness itself.
    const { FlakyCardTerminal } = await import("../src/terminal.js");
    const terminal = new FlakyCardTerminal();
    const roll = vi.spyOn(Math, "random").mockReturnValue(0.9); // high = approve

    try {
      const out = await runCardCheckout({ totalCents: 500, terminal, retries: 1 });
      expect(out.ok).toBe(true);
      expect(roll).toHaveBeenCalled();
    } finally {
      roll.mockRestore(); // NEVER leak a Math.random change into other tests
    }
  });
});

describe("runCardRefund — practice preview", () => {
  it("refunds with the same retry policy", async () => {
    const terminal = makeFakeTerminal({
      refund: vi.fn()
        .mockRejectedValueOnce(new Error("TIMEOUT"))
        .mockResolvedValue({ status: "approved", authCode: "REF9" }),
    });
    const sleep = vi.fn(noSleep);

    const out = await runCardRefund({
      authCode: "AUTH1", amountCents: 1064, terminal, sleep,
    });

    expect(out).toEqual({ ok: true, authCode: "REF9", attempts: 2 });
    expect(terminal.refund).toHaveBeenCalledWith("AUTH1", 1064);
    expect(sleep).toHaveBeenCalledWith(200);
  });
});
