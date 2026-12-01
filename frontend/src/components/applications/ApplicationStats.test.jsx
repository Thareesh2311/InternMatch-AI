
import {
  afterEach,
  describe,
  expect,
  it
} from "vitest";

import {
  cleanup,
  render,
  screen
} from "@testing-library/react";

import ApplicationStats from "./ApplicationStats";

afterEach(cleanup);

describe("ApplicationStats", () => {
  it("displays the supplied account totals", () => {
    render(
      <ApplicationStats
        stats={{
          total: 4,
          Applied: 2,
          Shortlisted: 0,
          Interview: 1,
          Offered: 1,
          Rejected: 0
        }}
      />
    );

    const expected = {
      Total: "4",
      Applied: "2",
      Shortlisted: "0",
      Interview: "1",
      Offered: "1",
      Rejected: "0"
    };

    for (const [label, value] of Object.entries(
      expected
    )) {
      const card = screen
        .getByText(label)
        .closest(".application-stat-card");

      expect(
        card.querySelector("strong").textContent
      ).toBe(value);
    }
  });

  it("does not invent numbers when stats are unavailable", () => {
    render(
      <ApplicationStats stats={null} />
    );

    const values = document.querySelectorAll(
      ".application-stat-card strong"
    );

    expect(values.length).toBe(6);

    for (const value of values) {
      expect(value.textContent).toBe("—");
    }
  });
});
