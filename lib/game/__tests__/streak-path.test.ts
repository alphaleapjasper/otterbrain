import { describe, expect, it } from "vitest";
import { addDays, daysBetween, displayStreak, meetGoal, sgDay, weekKey, MAX_FREEZES } from "../streak";
import { LESSONS_PER_UNIT, NODES_PER_UNIT, completeNode, nodeAt, pathFor, unitsFor } from "../path";

describe("Singapore days", () => {
  it("rolls over at midnight Singapore time, not UTC", () => {
    expect(sgDay(new Date("2026-12-19T15:59:00Z"))).toBe("2026-12-19");
    expect(sgDay(new Date("2026-12-19T16:00:00Z"))).toBe("2026-12-20");
  });

  it("counts whole days between dates", () => {
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("starts weeks on Monday", () => {
    expect(weekKey("2026-12-21")).toBe("2026-12-21"); // Monday
    expect(weekKey("2026-12-27")).toBe("2026-12-21"); // Sunday
    expect(weekKey("2026-12-28")).toBe("2026-12-28");
  });
});

describe("streak", () => {
  const fresh = { count: 0, lastDay: null, freezes: 0 };

  it("starts at 1 the first time the goal is met", () => {
    const r = meetGoal(fresh, "2026-12-19");
    expect(r.state.count).toBe(1);
    expect(r.extended).toBe(true);
  });

  it("does not count the same day twice", () => {
    const once = meetGoal(fresh, "2026-12-19").state;
    const r = meetGoal(once, "2026-12-19");
    expect(r.state.count).toBe(1);
    expect(r.extended).toBe(false);
  });

  it("grows on consecutive days", () => {
    const r = meetGoal({ count: 4, lastDay: "2026-12-18", freezes: 0 }, "2026-12-19");
    expect(r.state.count).toBe(5);
  });

  it("uses freezes to cover missed days", () => {
    const r = meetGoal({ count: 10, lastDay: "2026-12-16", freezes: 2 }, "2026-12-19");
    expect(r.state.count).toBe(11);
    expect(r.usedFreezes).toBe(2);
    expect(r.state.freezes).toBe(0);
  });

  it("restarts when there aren't enough freezes", () => {
    const r = meetGoal({ count: 10, lastDay: "2026-12-15", freezes: 2 }, "2026-12-19");
    expect(r.state.count).toBe(1);
    expect(r.broken).toBe(true);
    expect(r.state.freezes).toBe(2);
  });

  it("earns a freeze every 7 days, up to the cap", () => {
    const r = meetGoal({ count: 6, lastDay: "2026-12-18", freezes: 0 }, "2026-12-19");
    expect(r.earnedFreeze).toBe(true);
    expect(r.state.freezes).toBe(1);
    const capped = meetGoal({ count: 13, lastDay: "2026-12-18", freezes: MAX_FREEZES }, "2026-12-19");
    expect(capped.earnedFreeze).toBe(false);
    expect(capped.state.freezes).toBe(MAX_FREEZES);
  });

  it("shows a live streak until a gap can't be covered", () => {
    const s = { count: 5, lastDay: "2026-12-18", freezes: 1 };
    expect(displayStreak(s, "2026-12-19")).toBe(5);
    expect(displayStreak(s, "2026-12-20")).toBe(5); // one missed day, one freeze
    expect(displayStreak(s, "2026-12-21")).toBe(0);
    expect(displayStreak(s, null)).toBe(5);
  });
});

describe("path", () => {
  it("makes one unit per topic, each with lessons and a checkpoint", () => {
    const units = unitsFor("maths");
    expect(units.length).toBeGreaterThan(5);
    expect(NODES_PER_UNIT).toBe(LESSONS_PER_UNIT + 1);
    expect(nodeAt(units[0], LESSONS_PER_UNIT).kind).toBe("checkpoint");
    expect(nodeAt(units[0], 0).difficulty).toBe("foundation");
    expect(nodeAt(units[0], LESSONS_PER_UNIT - 1).difficulty).toBe("challenging");
  });

  it("unlocks nodes one after another", () => {
    const path = pathFor("maths", {});
    expect(path[0].nodes[0].status).toBe("current");
    expect(path[0].nodes[1].status).toBe("locked");
    expect(path[1].nodes[0].status).toBe("locked");
  });

  it("moves the current node forward as lessons finish", () => {
    let done = completeNode({}, "maths:whole-numbers", 0);
    done = completeNode(done, "maths:whole-numbers", 1);
    const path = pathFor("maths", done);
    expect(path[0].nodes.map((n) => n.status)).toEqual(["done", "done", "current", "locked", "locked"]);
  });

  it("never lowers progress when an earlier lesson is replayed", () => {
    const done = completeNode({ "maths:whole-numbers": 3 }, "maths:whole-numbers", 0);
    expect(done["maths:whole-numbers"]).toBe(3);
  });

  it("jumps ahead: passing a later checkpoint completes everything before it", () => {
    const units = unitsFor("maths");
    const done = completeNode({}, units[2].id, LESSONS_PER_UNIT, { jump: true });
    const path = pathFor("maths", done);
    expect(path[0].complete && path[1].complete && path[2].complete).toBe(true);
    expect(path[3].nodes[0].status).toBe("current");
  });
});
