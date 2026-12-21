export interface Meta {
  cover?: string | null;
  id: string;
  name: string;
  description: string;
  engine: string;
  version: string;
  dimension: string;
  genre: string;
  platforms: string;
  mode: string;
  units: string;
  template: string;
}
export interface Field {
  id: string;
  group: string;
  name: string;
  kind: string;
  value: string;
  description: string;
  required: boolean;
}
export interface Link {
  kind: string;
  target: string;
}
export interface Item {
  id: string;
  target: string | null;
  kind: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
  layer: string;
  color: string;
  properties: Record<string, string>;
}
export interface Rule {
  id: string;
  name: string;
  event: string;
  variable: string | null;
  op: string;
  threshold: number;
  delta: number;
  from: string;
  to: string;
  description: string;
}
export interface Entity {
  id: string;
  kind: string;
  name: string;
  parent: string | null;
  description: string;
  color: string;
  star: boolean;
  status: string;
  owner: string;
  created: number;
  modified: number;
  fields: Field[];
  links: Link[];
  items: Item[];
  rules: Rule[];
  file: string;
  rt: string;
  antt: string;
}
export interface Project {
  meta: Meta;
  entities: Entity[];
}
export interface Recent {
  cover?: string;
  path: string;
  meta: Meta;
  modified: number;
}
export interface Opened {
  path: string;
  project: Project;
}
export interface Issue {
  id: string;
  field: string;
  level: string;
  message: string;
}
export interface Edge {
  from: string;
  to: string;
  kind: string;
}
export interface Analysis {
  edges: Edge[];
  issues: Issue[];
  inherited: Record<string, Field[]>;
}
export interface Report {
  id: string;
  status: string;
  log: string;
  fingerprint: string;
  time: number;
  tool: string;
}
export const uid = () => crypto.randomUUID();
export const kinds = [
  "Object",
  "Category",
  "Character",
  "Map",
  "UI",
  "Logic",
  "Document",
  "Quest",
];
export const groups = [
  "Properties",
  "Variables",
  "Events",
  "States",
  "Tests",
  "Comments",
];
export const fieldTypes = [
  "String",
  "Integer",
  "Float",
  "Boolean",
  "Enum",
  "Vector2",
  "Vector3",
  "Color",
  "Array",
  "Object Reference",
  "Category Reference",
  "Asset Reference",
  "Map Reference",
  "UI Reference",
  "Custom Structure",
];
export const relations = [
  "References",
  "Depends On",
  "Interacts With",
  "Contains",
  "Inherits From",
  "Triggers",
  "Modifies",
  "Requires",
  "Uses Asset",
  "Located In",
  "Opens",
  "Overrides",
  "Custom Relation",
];
export const engines = [
  "Engine Independent",
  "Unreal Engine",
  "Unity",
  "Godot",
  "GameMaker",
  "CRYENGINE",
  "Stride",
  "Custom Engine",
];
export const entity = (
  name: string,
  kind: string,
  parent: string | null,
): Entity => ({
  id: uid(),
  name,
  kind,
  parent,
  description: "",
  color: "#f2cd65",
  star: false,
  status: "Draft",
  owner: "",
  created: Date.now(),
  modified: Date.now(),
  fields: [],
  links: [],
  items: [],
  rules: [],
  file: "",
  rt: "",
  antt: "",
});
export const emptyMeta = (): Meta => ({
  id: uid(),
  name: "",
  description: "",
  engine: engines[0],
  version: "",
  dimension: "3D",
  genre: "",
  platforms: "Windows",
  mode: "Single player",
  units: "m",
  template: "Standard",
});
