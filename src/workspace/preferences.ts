export const WORKSPACE_KEY = "reels-studio-workspace-v1";
export const DEFAULT_WORKSPACE = {
  version: 1 as const,
  batch: true,
  properties: true,
  focus: false,
  batchWidth: 236,
  propertiesWidth: 312,
  density: "comfortable" as "comfortable" | "compact",
};
export type WorkspacePreferences = typeof DEFAULT_WORKSPACE;
export function validateWorkspace(value: unknown): WorkspacePreferences {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return { ...DEFAULT_WORKSPACE };
  const v = value as Record<string, unknown>;
  if (
    Object.keys(v).sort().join() !==
      Object.keys(DEFAULT_WORKSPACE).sort().join() ||
    v.version !== 1 ||
    ![v.batch, v.properties, v.focus].every((x) => typeof x === "boolean") ||
    !Number.isInteger(v.batchWidth) ||
    Number(v.batchWidth) < 200 ||
    Number(v.batchWidth) > 360 ||
    !Number.isInteger(v.propertiesWidth) ||
    Number(v.propertiesWidth) < 280 ||
    Number(v.propertiesWidth) > 420 ||
    !["comfortable", "compact"].includes(String(v.density))
  )
    return { ...DEFAULT_WORKSPACE };
  return {
    version: 1,
    batch: v.batch as boolean,
    properties: v.properties as boolean,
    focus: v.focus as boolean,
    batchWidth: Number(v.batchWidth),
    propertiesWidth: Number(v.propertiesWidth),
    density: v.density as WorkspacePreferences["density"],
  };
}
export function readWorkspace(): WorkspacePreferences {
  try {
    const raw = localStorage.getItem(WORKSPACE_KEY);
    return raw && raw.length <= 4096
      ? validateWorkspace(JSON.parse(raw))
      : { ...DEFAULT_WORKSPACE };
  } catch {
    return { ...DEFAULT_WORKSPACE };
  }
}
