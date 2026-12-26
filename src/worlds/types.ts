// Types people see. Kept apart so they never need the types of three.
/** What the ground is made of. */
export type Ground = "mud" | "sand" | "snow" | "red";
/** The light a world stands in. */
export type Light = "day" | "sunset" | "golden" | "noon" | "night";
export interface Art { svg: string; box: [x: number, y: number, w: number, h: number]; drips?: number }
/** Where a camera stands and what it looks at. */
export interface Shot { from: [x: number, y: number, z: number]; to: [x: number, y: number, z: number]; /** How wide it sees, in degrees from top to bottom (30). */ fov?: number; /** What is sharp. Without it, that is what it looks at. */ focus?: [x: number, y: number, z: number]; /** How wide the lens is open. More blurs whatever isn't in focus (0.06). */ open?: number }
