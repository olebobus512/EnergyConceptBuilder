import { invoke } from "@tauri-apps/api/core";
import type {
  Meta,
  Recent,
  Opened,
  Project,
  Analysis,
  Entity,
  Report,
} from "./types";
const call = <T>(op: string, args: object = {}) =>
  invoke<T>("request", { op, args });
export const api = {
  startup: () => call<Opened | null>("startup"),
  recent: () => call<Recent[]>("recent"),
  folder: () => call<string | null>("folder"),
  create: (meta: Meta, base: string) =>
    call<Opened | null>("create", { meta, base }),
  open: (path?: string, copy = false) =>
    call<Opened | null>("open", { path, copy }),
  save: (project: Project) => call<void>("save", { project }),
  history: () => call<string[]>("history"),
  previous: (name: string) => call<Project>("previous", { name }),
  analyze: (project: Project) => call<Analysis>("analyze", { project }),
  assets: () => call<Entity[]>("assets"),
  preview: (entity: Entity) => call<string>("preview", { entity }),
  export: (
    project: Project,
    id: string | null,
    format: string,
    dependencies: boolean,
  ) => call<string | null>("export", { project, id, format, dependencies }),
  simulate: (entity: Entity, event: string) =>
    call<string>("simulate", { entity, event }),
  verify: (project: Project, id: string, image: string) =>
    call<Report>("verify", { project, id, image }),
  cancel: () => invoke("cancel"),
  reports: (project: Project) => call<Report[]>("reports", { project }),
  probe: (image: string) => call<string>("probe", { image }),
};
