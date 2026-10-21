const key = "reels-studio-view-v1";
export type ViewPreferences = {
  safe: boolean;
  profile: "reels" | "shorts" | "tiktok";
};
export function readViewPreferences(): ViewPreferences {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null");
    if (
      typeof v?.safe === "boolean" &&
      ["reels", "shorts", "tiktok"].includes(v.profile)
    )
      return { safe: v.safe, profile: v.profile };
  } catch {
    /* Restricted storage must not prevent editing. */
  }
  return { safe: true, profile: "reels" };
}
export function saveViewPreferences(v: ViewPreferences) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* View only, never critical session data. */
  }
}
