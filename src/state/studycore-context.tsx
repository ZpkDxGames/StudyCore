"use client";

import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useRef,
  type Dispatch,
  type ReactNode,
} from "react";
import { loadEnvelopeFromStorage, saveEnvelopeToStorage } from "@/lib/storage";
import { STUDYCORE_STORAGE_KEY } from "@/types";
import {
  createInitialStudyCoreState,
  studyCoreReducer,
  type StudyCoreAction,
  type StudyCoreState,
} from "./studycore-reducer";

interface StudyCoreContextValue {
  state: StudyCoreState;
  dispatch: Dispatch<StudyCoreAction>;
}

const StudyCoreContext = createContext<StudyCoreContextValue | null>(null);

export function StudyCoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(
    studyCoreReducer,
    undefined,
    createInitialStudyCoreState,
  );
  const hasHydratedRef = useRef(false);
  const skipNextPersistRef = useRef(false);

  useEffect(() => {
    const hydrateFromStorage = () => {
      const result = loadEnvelopeFromStorage();
      hasHydratedRef.current = true;

      if (result.ok) {
        skipNextPersistRef.current = true;
        dispatch({ type: "HYDRATE_SUCCESS", envelope: result.envelope });
        return;
      }

      skipNextPersistRef.current = false;

      if (result.reason === "corrupted") {
        dispatch({
          type: "HYDRATE_CORRUPTED",
          rawPayload: result.rawPayload,
          errors: result.errors,
        });
        return;
      }

      dispatch({ type: "HYDRATE_UNAVAILABLE", errors: result.errors });
    };

    hydrateFromStorage();

    const handleStorageChange = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) {
        return;
      }
      if (event.key !== null && event.key !== STUDYCORE_STORAGE_KEY) {
        return;
      }
      hydrateFromStorage();
    };

    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  useEffect(() => {
    if (!hasHydratedRef.current || state.status !== "ready") {
      return;
    }

    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }

    const saveResult = saveEnvelopeToStorage(state.envelope);
    if (!saveResult.ok) {
      dispatch({ type: "STORAGE_WRITE_ERROR", error: saveResult.error });
    }
  }, [state.envelope, state.status]);

  return (
    <StudyCoreContext.Provider value={{ state, dispatch }}>
      {children}
    </StudyCoreContext.Provider>
  );
}

export function useStudyCore(): StudyCoreContextValue {
  const context = useContext(StudyCoreContext);
  if (!context) {
    throw new Error("useStudyCore must be used within a StudyCoreProvider");
  }
  return context;
}
