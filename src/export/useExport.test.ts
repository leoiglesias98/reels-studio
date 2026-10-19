import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useExport } from "./useExport";
import type { ExportClient, Status } from "./client";
it("resposta atrasada do poll não restaura pendentes após cancelar o lote", async () => {
  const status = (waiting: number): Status => ({
    overview: {
      jobs: [],
      total: 80,
      finished: 80 - waiting,
      waiting,
      interrupted: 0,
      active: null,
    },
    error: null,
  });
  let resolve!: (v: Status) => void;
  const stale = new Promise<Status>((r) => {
    resolve = r;
  });
  const client: ExportClient = {
    available: true,
    status: vi.fn().mockReturnValueOnce(stale).mockResolvedValue(status(0)),
    action: vi.fn(async () => {}),
    diagnostic: vi.fn(),
    pickDestination: vi.fn(),
    enqueue: vi.fn(),
  };
  const { result } = renderHook(() => useExport(client));
  await act(async () => {
    await result.current.act({
      op: "cancel_all",
      confirm: true,
      include_running: false,
    });
  });
  expect(result.current.status?.overview.waiting).toBe(0);
  await act(async () => {
    resolve(status(80));
    await stale;
  });
  await waitFor(() => expect(result.current.status?.overview.waiting).toBe(0));
});
