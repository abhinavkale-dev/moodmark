// Types people see. Kept apart so they never need the types of three.
/** What the ground is made of. */
export type Ground = "mud" | "sand" | "snow" | "red";
/** The light a world stands in. */
export type Light = "day" | "sunset" | "noon" | "night";
export interface Art { svg: string; box: [x: number, y: number, w: number, h: number]; drips?: number }
