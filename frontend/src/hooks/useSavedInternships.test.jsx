
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from "vitest";

import {
  act,
  cleanup,
  renderHook,
  waitFor
} from "@testing-library/react";

import useSavedInternships from "./useSavedInternships";

import {
  getSavedIds,
  saveInternship,
  unsaveInternship
} from "../services/trackerService";

vi.mock("../services/trackerService", () => ({
  getSavedIds: vi.fn(),
  saveInternship: vi.fn(),
  unsaveInternship: vi.fn()
}));

vi.mock("./useAuth", () => ({
  useAuth: () => ({
    user: {
      id: "test-account"
    }
  })
}));

const INTERNSHIP_ID =
  "507f1f77bcf86cd799439011";

beforeEach(() => {
  vi.resetAllMocks();

  getSavedIds.mockResolvedValue([]);
  saveInternship.mockResolvedValue({
    success: true
  });
  unsaveInternship.mockResolvedValue({
    success: true
  });
});

afterEach(cleanup);

describe("useSavedInternships", () => {
  it("loads saved IDs from the API", async () => {
    getSavedIds.mockResolvedValue([
      INTERNSHIP_ID
    ]);

    const { result } = renderHook(
      () => useSavedInternships()
    );

    await waitFor(() => {
      expect(
        result.current.loadingSaved
      ).toBe(false);
    });

    expect(
      result.current.savedIds
    ).toEqual([
      INTERNSHIP_ID
    ]);

    expect(
      result.current.savedSet.has(
        INTERNSHIP_ID
      )
    ).toBe(true);

    expect(
      getSavedIds
    ).toHaveBeenCalledTimes(1);
  });

  it("saves and removes an internship", async () => {
    const { result } = renderHook(
      () => useSavedInternships()
    );

    await waitFor(() => {
      expect(
        result.current.loadingSaved
      ).toBe(false);
    });

    await act(async () => {
      await result.current.toggleSave(
        INTERNSHIP_ID
      );
    });

    expect(
      saveInternship
    ).toHaveBeenCalledWith(
      INTERNSHIP_ID
    );

    expect(
      result.current.savedSet.has(
        INTERNSHIP_ID
      )
    ).toBe(true);

    await act(async () => {
      await result.current.toggleSave(
        INTERNSHIP_ID
      );
    });

    expect(
      unsaveInternship
    ).toHaveBeenCalledWith(
      INTERNSHIP_ID
    );

    expect(
      result.current.savedSet.has(
        INTERNSHIP_ID
      )
    ).toBe(false);
  });

  it("allows retrying after an API error", async () => {
    saveInternship
      .mockRejectedValueOnce({
        response: {
          data: {
            message: "Temporary failure"
          }
        }
      })
      .mockResolvedValueOnce({
        success: true
      });

    const { result } = renderHook(
      () => useSavedInternships()
    );

    await waitFor(() => {
      expect(
        result.current.loadingSaved
      ).toBe(false);
    });

    await act(async () => {
      await result.current.toggleSave(
        INTERNSHIP_ID
      );
    });

    expect(
      result.current.savedError
    ).toBe("Temporary failure");

    expect(
      result.current.savedSet.has(
        INTERNSHIP_ID
      )
    ).toBe(false);

    await act(async () => {
      await result.current.toggleSave(
        INTERNSHIP_ID
      );
    });

    expect(
      saveInternship
    ).toHaveBeenCalledTimes(2);

    expect(
      result.current.savedError
    ).toBe("");

    expect(
      result.current.savedSet.has(
        INTERNSHIP_ID
      )
    ).toBe(true);
  });

  it("rejects invalid internship IDs", async () => {
    const { result } = renderHook(
      () => useSavedInternships()
    );

    await waitFor(() => {
      expect(
        result.current.loadingSaved
      ).toBe(false);
    });

    await act(async () => {
      await result.current.toggleSave(
        "not-a-valid-id"
      );
    });

    expect(
      saveInternship
    ).not.toHaveBeenCalled();

    expect(
      unsaveInternship
    ).not.toHaveBeenCalled();
  });
});
