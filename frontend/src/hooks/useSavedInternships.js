
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";

import {
  getSavedIds,
  saveInternship,
  unsaveInternship
} from "../services/trackerService";

import { useAuth } from "./useAuth";

const errorMessage = (error) => {
  return (
    error.response?.data?.message ||
    "Unable to update saved internships. Please try again."
  );
};

const isMongoId = (value) => {
  return /^[0-9a-f]{24}$/i.test(String(value));
};

export default function useSavedInternships() {
  const { user } = useAuth();

  const userId = user?._id ?? user?.id;

  const [savedIds, setSavedIds] = useState([]);

  const [loadingSaved, setLoadingSaved] =
    useState(true);

  const [savedError, setSavedError] =
    useState("");

  const [pendingIds, setPendingIds] =
    useState([]);

  const pendingRef = useRef(new Set());

  useEffect(() => {
    let active = true;

    const loadSaved = async () => {
      setLoadingSaved(true);
      setSavedIds([]);
      setSavedError("");

      try {
        const ids = await getSavedIds();

        if (!active) {
          return;
        }

        const validIds = Array.isArray(ids)
          ? [
              ...new Set(
                ids
                  .map(String)
                  .filter(isMongoId)
              )
            ]
          : [];

        setSavedIds(validIds);
      } catch (error) {
        if (!active) {
          return;
        }

        setSavedError(
          errorMessage(error)
        );
      } finally {
        if (active) {
          setLoadingSaved(false);
        }
      }
    };

    loadSaved();

    return () => {
      active = false;
    };
  }, [userId]);

  const savedSet = useMemo(() => {
    return new Set(savedIds);
  }, [savedIds]);

  const setBookmark = useCallback(
    async (internshipId, shouldSave) => {
      const id = String(internshipId);

      if (!isMongoId(id)) {
        setSavedError(
          "Invalid internship ID."
        );

        return false;
      }

      if (
        loadingSaved ||
        pendingRef.current.has(id)
      ) {
        return false;
      }

      setSavedError("");

      pendingRef.current.add(id);

      setPendingIds([
        ...pendingRef.current
      ]);

      try {
        if (shouldSave) {
          await saveInternship(id);
        } else {
          await unsaveInternship(id);
        }

        setSavedIds((current) => {
          if (shouldSave) {
            return [
              ...new Set([
                ...current,
                id
              ])
            ];
          }

          return current.filter(
            (savedId) => savedId !== id
          );
        });

        return true;
      } catch (error) {
        setSavedError(
          errorMessage(error)
        );

        return false;
      } finally {
        pendingRef.current.delete(id);

        setPendingIds([
          ...pendingRef.current
        ]);
      }
    },
    [loadingSaved]
  );

  const toggleSave = useCallback(
    async (internshipId) => {
      const id = String(internshipId);

      if (
        loadingSaved ||
        pendingRef.current.has(id)
      ) {
        return false;
      }

      const shouldSave = !savedSet.has(id);

      return setBookmark(
        id,
        shouldSave
      );
    },
    [
      loadingSaved,
      savedSet,
      setBookmark
    ]
  );

  const clearSavedError = useCallback(() => {
    setSavedError("");
  }, []);

  return {
    savedIds,
    savedSet,
    loadingSaved,
    savedError,
    pendingIds,
    toggleSave,
    setBookmark,
    clearSavedError
  };
}
