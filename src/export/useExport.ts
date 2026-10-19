import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "../library/types";
import type { Action, Diagnostic, ExportClient, Status } from "./client";
export function useExport(client: ExportClient) {
  const [status, setStatus] = useState<Status | null>(null);
  const [diagnostic, setDiagnostic] = useState<Diagnostic | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [offset, setOffset] = useState(0);
  const operation = useRef(false);
  const statusSequence = useRef(0);
  useEffect(() => {
    if (!client.available) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      const sequence = ++statusSequence.current;
      try {
        const result = await client.status(offset);
        if (alive && sequence === statusSequence.current) setStatus(result);
      } catch (e) {
        if (alive && sequence === statusSequence.current)
          setError(errorMessage(e));
      } finally {
        if (alive) timer = setTimeout(() => void poll(), 1000);
      }
    }
    void poll();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [client, offset]);
  const refresh = useCallback(async () => {
    const sequence = ++statusSequence.current;
    const result = await client.status(offset);
    if (sequence === statusSequence.current) setStatus(result);
  }, [client, offset]);
  async function checkTools() {
    try {
      setDiagnostic(await client.diagnostic());
    } catch (e) {
      setDiagnostic({ available: false, message: errorMessage(e) });
    }
  }
  async function act(action: Action) {
    if (operation.current) return false;
    operation.current = true;
    statusSequence.current++;
    setBusy(true);
    setError("");
    try {
      await client.action(action);
      if (action.op === "clear_finished") {
        setOffset(0);
        const sequence = ++statusSequence.current;
        const result = await client.status(0);
        if (sequence === statusSequence.current) setStatus(result);
      } else await refresh();
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }
  return {
    client,
    status,
    diagnostic,
    error,
    busy,
    offset,
    setOffset,
    checkTools,
    act,
    refresh,
  };
}
export type ExportState = ReturnType<typeof useExport>;
