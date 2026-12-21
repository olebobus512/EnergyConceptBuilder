<script setup lang="ts">
import {ref,computed} from 'vue'
import {current as e,create,ui,add,remove,incoming,project,task,panel,log,all} from '../store'
import {api} from '../api'
import {t} from '../preferences'
import {kinds} from '../types'
const name=ref(''),format=ref('Package'),deps=ref(true),id=ref(e.value?.id||''),path=ref('')
const count=computed(()=>ui.selected.reduce((n,id)=>n+incoming(id).length,0))
async function send(){path.value=await api.export(project.value!,id.value||null,format.value,deps.value)||'';if(path.value){log(path.value);panel('Output')}}
</script>
<template><div class="shade"><section class="dialog narrow">
<form v-if="ui.dialog==='create'" @submit.prevent="add(name)" class="stack"><h2>{{t('Create')}}</h2><label>{{t('Type')}}<select v-model="ui.create"><option v-for="v in kinds" :value="v">{{t(v)}}</option></select></label><label>{{t('Name')}}<input v-model.trim="name" autofocus required></label><label>{{t('Category')}}<select v-model="ui.parent"><option :value="null">/</option><option v-for="v in all.filter(e=>e.kind==='Category')" :value="v.id">{{v.name}}</option></select></label><button class="primary" :disabled="!name">{{t('Create')}}</button></form>
<template v-if="ui.dialog==='delete'"><h2>{{t('Delete')}} · {{ui.selected.length}}?</h2><p>{{t('Backlinks')}} · {{count}}</p><p v-for="v in all.filter(a=>ui.selected.includes(a.id))">{{v.name}}</p><button class="danger" @click="remove">{{t('Delete')}}</button></template>
<div v-if="ui.dialog==='export'" class="stack"><h2>AI Context Exporter</h2><select v-model="id"><option value="">{{t('Project')}}</option><option v-for="a in all" :value="a.id">{{a.name}}</option></select><select v-model="format"><option v-for="v in ['Package','Markdown','JSON','Text','AGENTS.md']">{{v}}</option></select><label v-if="id" class="row"><input type="checkbox" v-model="deps">Include dependencies</label><button class="primary" @click="task(send)">{{t('Export')}}</button><pre v-if="path">{{path}}</pre></div>
<div class="actions"><button @click="ui.dialog=''">{{t('Close')}}</button></div></section></div></template>
