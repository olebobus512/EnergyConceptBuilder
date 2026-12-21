<script setup lang="ts">
import { current as e, task, ui, panel, log, boundary } from "../store";
import { command as c, showMenu, clipboard } from "../contextMenu";
import { uid, type Rule } from "../types";
import { api } from "../api";
import { t } from "../preferences";
import Description from "./Description.vue";
function add() {
  const v = e.value!;
  boundary();
  if (!v.fields.some((f) => f.group === "Events"))
    v.fields.push({
      id: uid(),
      name: "Start",
      group: "Events",
      kind: "String",
      value: "",
      required: false,
      description: "",
    });
  if (!v.fields.some((f) => ["Integer", "Float"].includes(f.kind)))
    v.fields.push({
      id: uid(),
      name: "Counter",
      group: "Variables",
      kind: "Integer",
      value: "0",
      required: true,
      description: "",
    });
  v.rules.push({
    id: uid(),
    name: "Rule " + (v.rules.length + 1),
    event: v.fields.find((f) => f.group === "Events")!.name,
    variable: v.fields.find((f) => ["Integer", "Float"].includes(f.kind))!.id,
    op: ">=",
    threshold: 0,
    delta: 1,
    from: "",
    to: "",
    description: "",
  });
}
function simulate(event: string) {
  task(async () => {
    log(await api.simulate(e.value!, event));
    panel("Output");
  });
}
function menu(ev: MouseEvent, r?: Rule) {
  const entity = e.value!;
  showMenu(ev, r?.name || t("Logic"), [
    c("New rule", "plus", add),
    ...(r
      ? [
          c("Simulate", "play", () => simulate(r.event)),
          c("Copy link", "link", () => clipboard("[[" + r.id + "]]")),
          c("Duplicate", "duplicate", () => {
            boundary();
            entity.rules.push({
              ...r,
              id: uid(),
              name: r.name + " · " + t("Copy"),
            });
          }),
        ]
      : []),
    c("Rattle", "Rattle", () => (ui.editor = "Rattle")),
    ...(r
      ? [
          null,
          c(
            "Delete",
            "delete",
            () => {
              boundary();
              entity.rules.splice(entity.rules.indexOf(r), 1);
            },
            false,
            "",
            true,
          ),
        ]
      : []),
  ]);
}
</script>
<template>
  <article @contextmenu="menu($event)" v-if="e" class="sheet scroll">
    <div class="row">
      <h2>{{ e.name }} / {{ t("Logic") }}</h2>
      <span class="grow" /><button class="soft" @click="add">
        <Icon name="plus" />{{ t("Rule") }}
      </button>
    </div>
    <Description small v-model="e.description" />
    <section
      class="field stack"
      @contextmenu="menu($event, r)"
      v-for="(r, i) in e.rules"
      :id="r.id"
      :key="r.id"
    >
      <div class="row">
        <input class="grow" v-model="r.name" /><button
          @click="e.rules.splice(i, 1)"
        >
          <Icon name="delete" />
        </button>
      </div>
      <div class="form">
        <label
          >{{ t("Event")
          }}<select v-model="r.event">
            <option v-for="f in e.fields.filter((x) => x.group === 'Events')">
              {{ f.name }}
            </option>
          </select></label
        ><label
          >{{ t("Variable")
          }}<select v-model="r.variable">
            <option
              v-for="f in e.fields.filter((x) =>
                ['Integer', 'Float'].includes(x.kind),
              )"
              :value="f.id"
            >
              {{ f.name }}
            </option>
          </select></label
        >
        <label
          >{{ t("Condition") }}
          <div class="row">
            <select v-model="r.op">
              <option v-for="o in ['>=', '<=', '>', '<', '=', '!=']">
                {{ o }}
              </option></select
            ><input
              type="number"
              step="any"
              :value="r.threshold"
              @change="
                r.threshold = Number(($event.target as HTMLInputElement).value)
              "
            /></div
        ></label>
        <label
          >{{ t("Action") }} · Δ<input
            type="number"
            step="any"
            :value="r.delta"
            @change="
              r.delta = Number(($event.target as HTMLInputElement).value)
            "
        /></label>
        <label v-for="k in ['from', 'to'] as const"
          >{{ t("State") }} · {{ k
          }}<select v-model="r[k]">
            <option value="">—</option>
            <option v-for="f in e.fields.filter((x) => x.group === 'States')">
              {{ f.name }}
            </option>
          </select></label
        >
      </div>
      <Description small v-model="r.description" />
      <button @click="simulate(r.event)">
        <Icon name="play" />{{ t("Simulate") }} · {{ r.event }}
      </button>
    </section>
  </article>
</template>
