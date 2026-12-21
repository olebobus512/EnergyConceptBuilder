<script setup lang="ts">
import {
  current as e,
  incoming,
  get,
  select,
  target,
  ui,
  analysis,
  all,
  project,
} from "../store";
import { groups } from "../types";
import { t } from "../preferences";
import Description from "./Description.vue";
import { entityMenu } from "../menus";
import Fields from "./Fields.vue";
</script>
<template>
  <article v-if="e" class="scroll sheet" :key="e.id">
    <div class="row muted">
      <Icon :name="e.kind" :style="{ color: e.color }" />{{
        get(e.parent)?.name || project?.meta.name
      }}
      / {{ t(e.kind) }}<span class="grow" />{{ e.status }}
    </div>
    <input class="titleinput" v-model="e.name" />
    <Description v-model="e.description" />
    <div class="row wrap">
      <button class="soft" @click="ui.editor = 'Graph'">
        <Icon name="Graph" />{{ t("Graph") }}</button
      ><button
        class="link"
        v-for="l in incoming(e.id)"
        @click="select(l.from)"
        @contextmenu="entityMenu($event, get(l.from)!)"
      >
        ← {{ get(l.from)?.name }}
      </button>
    </div>
    <section v-if="e.kind === 'Category'" class="row wrap">
      <button
        v-for="v in all.filter((x) => x.parent === e!.id)"
        @click="select(v.id)"
        @contextmenu="entityMenu($event, v)"
      >
        <Icon :name="v.kind" />{{ v.name }}
      </button>
    </section>
    <details v-for="g in groups" :open="e.fields.some((f) => f.group === g)">
      <summary>{{ t(g) }}</summary>
      <Fields :group="g" />
    </details>
    <small>{{ e.id }}</small>
  </article>
</template>
