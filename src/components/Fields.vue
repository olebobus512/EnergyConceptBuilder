<script setup lang="ts">
import { computed } from "vue";
import { fieldTypes, uid } from "../types";
import { current as e, boundary, analysis, all } from "../store";
import { t } from "../preferences";
import Description from "./Description.vue";
const props = defineProps<{ group: string }>();
const fields = computed(
  () => e.value?.fields.filter((f) => f.group === props.group) || [],
);
const inherited = computed(() =>
  props.group === "Properties" && e.value
    ? (analysis.value.inherited[e.value.id] || []).filter(
        (f) => !fields.value.some((x) => x.name === f.name),
      )
    : [],
);
function add() {
  boundary();
  e.value!.fields.push({
    id: uid(),
    group: props.group,
    kind: "String",
    value: "",
    name: "",
    description: "",
    required: false,
  });
}
</script>
<template>
  <div v-if="e" class="stack">
    <div v-for="f in inherited" class="row">
      <Icon name="link" /><span class="grow">{{ f.name }} · {{ f.value }}</span
      ><button @click="e.fields.push({ ...f, id: uid() })">
        {{ t("Override") }}
      </button>
    </div>
    <section class="field" v-for="f in fields" :id="f.id" :key="f.id">
      <div class="row">
        <input class="grow" v-model="f.name" :placeholder="t('Name')" /><button
          class="ghost"
          :title="t('Delete')"
          @click="e.fields.splice(e.fields.indexOf(f), 1)"
        >
          <Icon name="close" />
        </button>
      </div>
      <div v-if="!['States', 'Events'].includes(group)" class="row">
        <select style="max-width: 46%" v-model="f.kind">
          <option v-for="v in fieldTypes">{{ v }}</option>
        </select>
        <select class="grow" v-if="f.kind === 'Boolean'" v-model="f.value">
          <option>true</option>
          <option>false</option>
        </select>
        <select
          class="grow"
          v-else-if="f.kind.endsWith('Reference')"
          v-model="f.value"
        >
          <option v-for="v in all" :value="v.id">{{ v.name }}</option>
        </select>
        <input
          class="grow"
          v-else
          v-model="f.value"
          :type="f.kind === 'Color' ? 'color' : 'text'"
          :placeholder="f.kind.startsWith('Vector') ? '[0,0]' : t('Value')"
        />
      </div>
      <details>
        <summary>{{ t("Description") }} {{ f.required ? "*" : "" }}</summary>
        <label class="row"
          ><input type="checkbox" v-model="f.required" />{{
            t("Required")
          }}</label
        ><Description small v-model="f.description" />
      </details>
    </section>
    <button class="soft" @click="add">
      <Icon name="plus" />{{ t(group) }}
    </button>
  </div>
</template>
