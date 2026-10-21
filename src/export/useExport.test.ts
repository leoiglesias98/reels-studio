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

it("filtro ignora resposta anterior e ajusta página quando o grupo diminui", async () => {
  let resolveOld!: (v: Status) => void;
  const old = new Promise<Status>((r) => {
    resolveOld = r;
  });
  const make = (total: number, filtered: number): Status => ({
    overview: {
      jobs: [],
      total,
      filtered_total: filtered,
      finished: 0,
      waiting: total,
      interrupted: 0,
      active: null,
    },
    error: null,
  });
  let waiting = 30;
  const client: ExportClient = {
    available: true,
    status: vi
      .fn()
      .mockReturnValueOnce(old)
      .mockImplementation(async () => make(60, waiting)),
    action: vi.fn(),
    diagnostic: vi.fn(),
    pickDestination: vi.fn(),
    enqueue: vi.fn(),
  };
  const { result } = renderHook(() => useExport(client));
  act(() => result.current.setGroup("waiting"));
  await waitFor(() =>
    expect(result.current.status?.overview.filtered_total).toBe(30),
  );
  act(() => result.current.setOffset(25));
  await waitFor(() =>
    expect(client.status).toHaveBeenCalledWith(25, "waiting"),
  );
  waiting = 5;
  await act(async () => {
    await result.current.refresh();
  });
  await waitFor(() => expect(result.current.offset).toBe(0));
  await act(async () => {
    resolveOld(make(999, 999));
    await old;
  });
  expect(result.current.status?.overview.total).toBe(60);
});
