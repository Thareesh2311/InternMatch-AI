
import {
  afterEach,
  describe,
  expect,
  it,
  vi
} from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen
} from "@testing-library/react";

import ApplicationCard from "./ApplicationCard";

afterEach(cleanup);

const fixture = {
  _id: "507f1f77bcf86cd799439011",
  company: "Fixture Company",
  title: "Software Engineering Intern",
  source: "greenhouse",
  location: "Hyderabad, India",
  status: "Interview",
  appliedAt: "2026-11-01T12:00:00.000Z"
};

describe("ApplicationCard", () => {
  it("shows the application's real details", () => {
    render(
      <ApplicationCard
        application={fixture}
        onView={() => {}}
        onDelete={() => {}}
        busy={false}
      />
    );

    expect(
      screen.getByText(fixture.company)
    ).toBeTruthy();

    expect(
      screen.getByText(fixture.title)
    ).toBeTruthy();

    expect(
      screen.getByText("Interview")
    ).toBeTruthy();

    expect(
      screen.getByText("Hyderabad, India")
    ).toBeTruthy();
  });

  it("opens the selected application", () => {
    const onView = vi.fn();

    render(
      <ApplicationCard
        application={fixture}
        onView={onView}
        onDelete={() => {}}
        busy={false}
      />
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /details/i
      })
    );

    expect(
      onView
    ).toHaveBeenCalledWith(fixture);
  });

  it("disables deletion during a pending operation", () => {
    const onDelete = vi.fn();

    render(
      <ApplicationCard
        application={fixture}
        onView={() => {}}
        onDelete={onDelete}
        busy={true}
      />
    );

    const deleteButton = screen.getByRole(
      "button",
      {
        name:
          "Delete tracking record for Software Engineering Intern"
      }
    );

    expect(deleteButton.disabled).toBe(true);

    fireEvent.click(deleteButton);

    expect(
      onDelete
    ).not.toHaveBeenCalled();
  });
});
